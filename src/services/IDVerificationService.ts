import { firebaseService } from './FirebaseService';

export interface IDVerificationResult {
	success: boolean;
	submissionId?: string;
	data?: any;
	error?: string;
}

class IDVerificationService {
	private baseUrl: string;

	constructor() {
		// Default to local dev LAN. You can override by constructing with a different base URL when wiring.
		this.baseUrl = 'http://192.168.100.24:3002';
	}

	async verifyWithVision(
		params: {
			userId: string;
			userEmail: string;
			userName: string;
			idType: string;
			frontImageUri: string;
			backImageUri?: string;
			selfieImageUri: string;
		}
	): Promise<IDVerificationResult> {
		try {
			const submissionId = `${params.userId}-${Date.now()}`;
			const formData = new FormData();

			formData.append('frontImage', {
				uri: params.frontImageUri,
				type: 'image/jpeg',
				name: 'front.jpg'
			} as any);

			if (params.backImageUri) {
				formData.append('backImage', {
					uri: params.backImageUri,
					type: 'image/jpeg',
					name: 'back.jpg'
				} as any);
			}

			formData.append('selfieImage', {
				uri: params.selfieImageUri,
				type: 'image/jpeg',
				name: 'selfie.jpg'
			} as any);

			formData.append('metadata', JSON.stringify({
				submissionId,
				userId: params.userId,
				userEmail: params.userEmail,
				userName: params.userName,
				idType: params.idType
			}));

			const response = await fetch(`${this.baseUrl}/api/mobile/verify-id-vision`, {
				method: 'POST',
				body: formData,
				headers: {
					'Content-Type': 'multipart/form-data'
				}
			});

			const json = await response.json();
			if (!response.ok) {
				return { success: false, submissionId, error: json.error || 'Verification failed' };
			}

			// Store minimal audit record
			await firebaseService.createAuditLog({
				userId: params.userId,
				action: 'ID_VERIFIED_VISION',
				resource: 'id_submissions',
				resourceId: submissionId,
				details: { method: 'vision', result: json.data?.faceMatch?.passed ? 'face_pass' : 'face_fail' }
			});

			return { success: true, submissionId, data: json.data };
		} catch (e: any) {
			return { success: false, error: e?.message || 'Network error' };
		}
	}
}

export const idVerificationService = new IDVerificationService();
export default IDVerificationService;


