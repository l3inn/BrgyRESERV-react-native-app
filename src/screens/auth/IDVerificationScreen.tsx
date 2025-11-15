import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator, Alert, ScrollView, Modal, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { launchCamera, launchImageLibrary, CameraOptions, ImageLibraryOptions } from 'react-native-image-picker';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';
import { useAuth } from '../../context/AuthContext';
import { idVerificationService } from '../../services/IDVerificationService';

const IDVerificationScreen: React.FC = () => {
	const { currentUser } = useAuth();
	const ID_TYPES = [
		{ code: 'PHIL_ID', label: 'PhilSys ID' },
		{ code: 'DRIVERS_LICENSE', label: 'Driver\'s License' },
		{ code: 'PASSPORT', label: 'Passport' },
		{ code: 'UMID', label: 'UMID' },
		{ code: 'POSTAL_ID', label: 'Postal ID' },
		{ code: 'PRC_ID', label: 'PRC ID' },
		{ code: 'PHILHEALTH_ID', label: 'PhilHealth ID' },
		{ code: 'TIN_ID', label: 'TIN ID' },
		{ code: 'SENIOR_ID', label: 'Senior Citizen ID' },
		{ code: 'PWD_ID', label: 'PWD ID' }
	];
	const [frontUri, setFrontUri] = useState<string | undefined>();
	const [backUri, setBackUri] = useState<string | undefined>();
	const [selfieUri, setSelfieUri] = useState<string | undefined>();
	const [loading, setLoading] = useState(false);
	const [result, setResult] = useState<any>(null);
	const [selectedIdType, setSelectedIdType] = useState<string>('PHIL_ID');
	const [showDropdown, setShowDropdown] = useState(false);

	const checkCameraPermission = async (): Promise<boolean> => {
		try {
			const permission = Platform.OS === 'ios' 
				? PERMISSIONS.IOS.CAMERA 
				: PERMISSIONS.ANDROID.CAMERA;
			
			const result = await check(permission);
			if (result === RESULTS.GRANTED) {
				return true;
			} else if (result === RESULTS.BLOCKED) {
				Alert.alert(
					'Camera Permission Required',
					'Camera access has been blocked. Please enable it in your device settings.',
					[
						{ text: 'Cancel', style: 'cancel' },
						{ text: 'Open Settings', onPress: () => openSettings() }
					]
				);
				return false;
			} else {
				const requestResult = await request(permission);
				if (requestResult === RESULTS.GRANTED) {
					return true;
				} else {
					Alert.alert(
						'Camera Permission Required',
						'This app needs camera access to take photos for ID verification.',
						[
							{ text: 'Cancel', style: 'cancel' },
							{ text: 'Try Again', onPress: () => checkCameraPermission() }
						]
					);
					return false;
				}
			}
		} catch (error) {
			console.error('Camera permission error:', error);
			Alert.alert('Error', 'Failed to check camera permission');
			return false;
		}
	};

	const checkPhotoLibraryPermission = async (): Promise<boolean> => {
		try {
			let permission;
			if (Platform.OS === 'ios') {
				permission = PERMISSIONS.IOS.PHOTO_LIBRARY;
			} else {
				// Android 13+ (API 33+) uses READ_MEDIA_IMAGES instead of READ_EXTERNAL_STORAGE
				// react-native-permissions handles this automatically, but we can be explicit
				const androidVersion = typeof Platform.Version === 'number' ? Platform.Version : parseInt(Platform.Version, 10);
				if (androidVersion >= 33) {
					permission = PERMISSIONS.ANDROID.READ_MEDIA_IMAGES;
				} else {
					permission = PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
				}
			}
			
			const result = await check(permission);
			if (result === RESULTS.GRANTED) {
				return true;
			} else if (result === RESULTS.BLOCKED) {
				Alert.alert(
					'Photo Library Permission Required',
					'Photo library access has been blocked. Please enable it in your device settings.',
					[
						{ text: 'Cancel', style: 'cancel' },
						{ text: 'Open Settings', onPress: () => openSettings() }
					]
				);
				return false;
			} else {
				const requestResult = await request(permission);
				if (requestResult === RESULTS.GRANTED) {
					return true;
				} else {
					Alert.alert(
						'Photo Library Permission Required',
						'This app needs photo library access to select images for ID verification.',
						[
							{ text: 'Cancel', style: 'cancel' },
							{ text: 'Try Again', onPress: () => checkPhotoLibraryPermission() }
						]
					);
					return false;
				}
			}
		} catch (error) {
			console.error('Photo library permission error:', error);
			Alert.alert('Error', 'Failed to check photo library permission');
			return false;
		}
	};

	const pickImage = async (setter: (uri?: string) => void, useCamera = true) => {
		try {
			// Check and request permissions before launching camera or image library
			if (useCamera) {
				const hasPermission = await checkCameraPermission();
				if (!hasPermission) {
					return;
				}
			} else {
				const hasPermission = await checkPhotoLibraryPermission();
				if (!hasPermission) {
					return;
				}
			}

			const common: CameraOptions & ImageLibraryOptions = {
				mediaType: 'photo',
				includeBase64: false,
				quality: 0.9,
				saveToPhotos: false
			};
			
			let resp;
			try {
				resp = useCamera ? await launchCamera(common) : await launchImageLibrary(common);
				
				// Check response immediately for errors (react-native-image-picker returns errors in response)
				if (resp.errorCode || resp.errorMessage) {
					const errorCode = resp.errorCode || '';
					const errorMessage = resp.errorMessage || 'Failed to get image';
					
					console.error('Image picker response error:', { errorCode, errorMessage });
					
					if (errorCode === 'camera_unavailable' || 
					    errorCode === 'permission' ||
					    errorCode === 'others' ||
					    errorMessage.includes('camera-is-restricted') || 
					    errorMessage.includes('restricted') ||
					    errorCode.includes('restricted') ||
					    errorMessage.toLowerCase().includes('system/camera-is-restricted')) {
						Alert.alert(
							'Camera Restricted',
							'Camera functionality is restricted by your device or device policy. Please check your device settings or contact your administrator.',
							[
								{ text: 'OK', style: 'default' },
								{ text: 'Open Settings', onPress: () => openSettings() }
							]
						);
					} else {
						Alert.alert('Camera Error', errorMessage);
					}
					return;
				}
			} catch (launchError: any) {
				console.error('Camera launch error:', launchError);
				const errorCode = launchError?.code || '';
				const errorMessage = launchError?.message || String(launchError) || 'Failed to launch camera';
				
				if (errorCode === 'camera_unavailable' || 
				    errorMessage.includes('camera-is-restricted') || 
				    errorMessage.includes('restricted') ||
				    errorMessage.toLowerCase().includes('system/camera-is-restricted') ||
				    errorCode.includes('restricted')) {
					Alert.alert(
						'Camera Restricted',
						'Camera functionality is restricted by your device or device policy. Please check your device settings or contact your administrator.',
						[
							{ text: 'OK', style: 'default' },
							{ text: 'Open Settings', onPress: () => openSettings() }
						]
					);
				} else {
					Alert.alert(
						'Camera Error',
						errorMessage || 'Failed to access camera. Please try again or use the gallery option.',
						[
							{ text: 'OK', style: 'default' }
						]
					);
				}
				return;
			}

			// Check response for cancellation
			if (resp.didCancel) return;

			const uri = resp.assets && resp.assets[0] && resp.assets[0].uri;
			if (uri) {
				setter(uri);
			} else {
				Alert.alert('Error', 'No image was selected');
			}
		} catch (e: any) {
			console.error('Image picker error:', e);
			const errorMessage = e?.message || String(e) || 'Failed to get image';
			const errorCode = e?.code || '';
			
			if (errorCode === 'camera_unavailable' || 
			    errorMessage.includes('camera-is-restricted') || 
			    errorMessage.includes('restricted') ||
			    errorCode.includes('restricted')) {
				Alert.alert(
					'Camera Restricted',
					'Camera functionality is restricted by your device or device policy. Please check your device settings or contact your administrator.',
					[
						{ text: 'OK', style: 'default' },
						{ text: 'Open Settings', onPress: () => openSettings() }
					]
				);
			} else {
				Alert.alert('Error', errorMessage);
			}
		}
	};

	const submit = async () => {
		try {
			if (!currentUser?.id) {
				Alert.alert('Not logged in', 'Please login first');
				return;
			}
			if (!frontUri) {
				Alert.alert('Missing', 'Front ID image is required');
				return;
			}
			if (!selfieUri) {
				Alert.alert('Missing', 'Selfie image is required');
				return;
			}
			setLoading(true);
			setResult(null);
			const resp = await idVerificationService.verifyWithVision({
				userId: currentUser.id,
				userEmail: currentUser.email || '',
				userName: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim(),
				idType: selectedIdType,
				frontImageUri: frontUri,
				backImageUri: backUri,
				selfieImageUri: selfieUri
			});
			if (!resp.success) {
				Alert.alert('Verification failed', resp.error || 'Unknown error');
			} else {
				setResult(resp.data);
			}
		} catch (e: any) {
			Alert.alert('Error', e?.message || 'Unexpected error');
		} finally {
			setLoading(false);
		}
	};

	return (
		<ScrollView contentContainerStyle={styles.container}>
			<Text style={styles.title}>ID Verification</Text>
			<Text style={styles.subtitle}>Submit a valid Philippine Government ID and a selfie.</Text>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Select ID Type</Text>
				<TouchableOpacity style={styles.dropdown} onPress={() => setShowDropdown(true)}>
					<Text style={styles.dropdownText}>
						{ID_TYPES.find(t => t.code === selectedIdType)?.label || 'Select ID Type'}
					</Text>
					<Icon name="keyboard-arrow-down" size={24} color="#6B7280" />
				</TouchableOpacity>
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Front of ID</Text>
				<View style={styles.row}>
					<TouchableOpacity style={styles.button} onPress={() => pickImage(setFrontUri, true)}>
						<Icon name="photo-camera" size={20} color="#fff" />
						<Text style={styles.buttonText}>Camera</Text>
					</TouchableOpacity>
					<TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => pickImage(setFrontUri, false)}>
						<Icon name="photo-library" size={20} color="#3B82F6" />
						<Text style={[styles.buttonText, styles.secondaryText]}>Gallery</Text>
					</TouchableOpacity>
				</View>
				{frontUri && <Image source={{ uri: frontUri }} style={styles.preview} />}
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Back of ID (optional)</Text>
				<View style={styles.row}>
					<TouchableOpacity style={styles.button} onPress={() => pickImage(setBackUri, true)}>
						<Icon name="photo-camera" size={20} color="#fff" />
						<Text style={styles.buttonText}>Camera</Text>
					</TouchableOpacity>
					<TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => pickImage(setBackUri, false)}>
						<Icon name="photo-library" size={20} color="#3B82F6" />
						<Text style={[styles.buttonText, styles.secondaryText]}>Gallery</Text>
					</TouchableOpacity>
				</View>
				{backUri && <Image source={{ uri: backUri }} style={styles.preview} />}
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Selfie (required)</Text>
				<View style={styles.row}>
					<TouchableOpacity style={styles.button} onPress={() => pickImage(setSelfieUri, true)}>
						<Icon name="photo-camera" size={20} color="#fff" />
						<Text style={styles.buttonText}>Camera</Text>
					</TouchableOpacity>
					<TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => pickImage(setSelfieUri, false)}>
						<Icon name="photo-library" size={20} color="#3B82F6" />
						<Text style={[styles.buttonText, styles.secondaryText]}>Gallery</Text>
					</TouchableOpacity>
				</View>
				{selfieUri && <Image source={{ uri: selfieUri }} style={styles.preview} />}
			</View>

			<TouchableOpacity style={[styles.submitButton, (!frontUri || !selfieUri) && styles.submitDisabled]} disabled={!frontUri || !selfieUri || loading} onPress={submit}>
				{loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Submit for Verification</Text>}
			</TouchableOpacity>

			{result && (
				<View style={styles.resultBox}>
					<Text style={styles.resultTitle}>Result</Text>
					<Text>Type: {result.documentType}</Text>
					<Text>Number: {result.documentNumber}</Text>
					<Text>Name: {result.firstName} {result.lastName}</Text>
					<Text>Birthdate: {result.dateOfBirth}</Text>
					<Text>Expiry: {result.expiryDate}</Text>
					<Text>Confidence: {Math.round((result.confidence || 0) * 100)}%</Text>
					<Text>Face Match: {result.faceMatch?.passed ? 'Passed' : 'Failed'} ({Math.round((result.faceMatch?.score || 0) * 100)}%)</Text>
				</View>
			)}

			{/* ID Type Dropdown Modal */}
			<Modal visible={showDropdown} transparent animationType="fade" onRequestClose={() => setShowDropdown(false)}>
				<TouchableOpacity style={styles.modalOverlay} onPress={() => setShowDropdown(false)}>
					<View style={styles.dropdownModal}>
						<View style={styles.dropdownHeader}>
							<Text style={styles.dropdownTitle}>Select ID Type</Text>
							<TouchableOpacity onPress={() => setShowDropdown(false)}>
								<Icon name="close" size={24} color="#6B7280" />
							</TouchableOpacity>
						</View>
						<ScrollView style={styles.dropdownList}>
							{ID_TYPES.map((type) => (
								<TouchableOpacity
									key={type.code}
									style={[styles.dropdownItem, selectedIdType === type.code && styles.dropdownItemSelected]}
									onPress={() => {
										setSelectedIdType(type.code);
										setShowDropdown(false);
									}}
								>
									<Text style={[styles.dropdownItemText, selectedIdType === type.code && styles.dropdownItemTextSelected]}>
										{type.label}
									</Text>
									{selectedIdType === type.code && <Icon name="check" size={20} color="#3B82F6" />}
								</TouchableOpacity>
							))}
						</ScrollView>
					</View>
				</TouchableOpacity>
			</Modal>
		</ScrollView>
	);
};

const styles = StyleSheet.create({
	container: {
		padding: 16,
		backgroundColor: '#FFFFFF'
	},
	title: {
		fontSize: 22,
		fontWeight: '700',
		marginBottom: 4
	},
	subtitle: {
		fontSize: 14,
		color: '#6B7280',
		marginBottom: 16
	},
	section: {
		marginBottom: 16
	},
	sectionTitle: {
		fontSize: 16,
		fontWeight: '600',
		marginBottom: 8
	},
	dropdown: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingVertical: 12,
		paddingHorizontal: 16,
		borderWidth: 1,
		borderColor: '#D1D5DB',
		borderRadius: 8,
		backgroundColor: '#FFFFFF'
	},
	dropdownText: {
		fontSize: 16,
		color: '#374151',
		flex: 1
	},
	modalOverlay: {
		flex: 1,
		backgroundColor: 'rgba(0, 0, 0, 0.5)',
		justifyContent: 'center',
		alignItems: 'center',
		padding: 20
	},
	dropdownModal: {
		backgroundColor: '#FFFFFF',
		borderRadius: 12,
		width: '100%',
		maxHeight: '70%',
		shadowColor: '#000',
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 8,
		elevation: 8
	},
	dropdownHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		padding: 16,
		borderBottomWidth: 1,
		borderBottomColor: '#E5E7EB'
	},
	dropdownTitle: {
		fontSize: 18,
		fontWeight: '600',
		color: '#1F2937'
	},
	dropdownList: {
		maxHeight: 300
	},
	dropdownItem: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingVertical: 16,
		paddingHorizontal: 16,
		borderBottomWidth: 1,
		borderBottomColor: '#F3F4F6'
	},
	dropdownItemSelected: {
		backgroundColor: 'rgba(59, 130, 246, 0.1)'
	},
	dropdownItemText: {
		fontSize: 16,
		color: '#374151',
		flex: 1
	},
	dropdownItemTextSelected: {
		color: '#1D4ED8',
		fontWeight: '600'
	},
	row: {
		flexDirection: 'row',
		gap: 12
	},
	button: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		backgroundColor: '#3B82F6',
		paddingVertical: 10,
		paddingHorizontal: 14,
		borderRadius: 8
	},
	buttonText: {
		color: '#FFFFFF',
		fontWeight: '600'
	},
	secondary: {
		backgroundColor: 'transparent',
		borderWidth: 1,
		borderColor: '#3B82F6'
	},
	secondaryText: {
		color: '#3B82F6'
	},
	preview: {
		marginTop: 8,
		width: '100%',
		height: 180,
		borderRadius: 8
	},
	submitButton: {
		marginTop: 8,
		backgroundColor: '#10B981',
		paddingVertical: 12,
		borderRadius: 8,
		alignItems: 'center'
	},
	submitDisabled: {
		opacity: 0.6
	},
	submitText: {
		color: '#FFFFFF',
		fontWeight: '700'
	},
	resultBox: {
		marginTop: 16,
		padding: 12,
		backgroundColor: '#F3F4F6',
		borderRadius: 8
	},
	resultTitle: {
		fontSize: 16,
		fontWeight: '700',
		marginBottom: 6
	}
});

export default IDVerificationScreen;


