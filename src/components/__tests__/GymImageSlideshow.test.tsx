import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import GymImageSlideshow from '../GymImageSlideshow';
import { GymImage } from '../../types';

// Mock sample data
const mockImages: GymImage[] = [
  {
    id: '1',
    url: 'https://example.com/image1.jpg',
    name: 'Gym Image 1',
    uploadedAt: new Date(),
    isPrimary: true,
  },
  {
    id: '2',
    url: 'https://example.com/image2.jpg',
    name: 'Gym Image 2',
    uploadedAt: new Date(),
    isPrimary: false,
  },
  {
    id: '3',
    url: 'https://example.com/image3.jpg',
    name: 'Gym Image 3',
    uploadedAt: new Date(),
    isPrimary: false,
  },
];

describe('GymImageSlideshow', () => {
  it('renders with single image', () => {
    const singleImage = [mockImages[0]];
    const { getByTestId } = render(
      <GymImageSlideshow
        images={singleImage}
        isVisible={true}
        height={200}
      />
    );
    
    // Should not show navigation controls for single image
    expect(() => getByTestId('nav-button')).toThrow();
  });

  it('renders with multiple images and shows controls', () => {
    const { getByTestId } = render(
      <GymImageSlideshow
        images={mockImages}
        isVisible={true}
        height={200}
      />
    );
    
    // Should show navigation controls for multiple images
    expect(getByTestId('prev-button')).toBeTruthy();
    expect(getByTestId('next-button')).toBeTruthy();
    expect(getByTestId('play-button')).toBeTruthy();
  });

  it('shows placeholder when no images provided', () => {
    const { getByText } = render(
      <GymImageSlideshow
        images={[]}
        isVisible={true}
        height={200}
      />
    );
    
    expect(getByText('Gymnasium Image')).toBeTruthy();
  });

  it('handles navigation between images', async () => {
    const { getByTestId, getByText } = render(
      <GymImageSlideshow
        images={mockImages}
        isVisible={true}
        height={200}
        autoPlay={false}
      />
    );
    
    // Initially should show first image
    expect(getByText('1 / 3')).toBeTruthy();
    
    // Click next button
    fireEvent.press(getByTestId('next-button'));
    
    await waitFor(() => {
      expect(getByText('2 / 3')).toBeTruthy();
    });
    
    // Click previous button
    fireEvent.press(getByTestId('prev-button'));
    
    await waitFor(() => {
      expect(getByText('1 / 3')).toBeTruthy();
    });
  });

  it('toggles play/pause functionality', async () => {
    const { getByTestId } = render(
      <GymImageSlideshow
        images={mockImages}
        isVisible={true}
        height={200}
        autoPlay={true}
      />
    );
    
    const playButton = getByTestId('play-button');
    
    // Initially should be playing
    expect(playButton).toBeTruthy();
    
    // Click to pause
    fireEvent.press(playButton);
    
    // Should show play icon (paused state)
    await waitFor(() => {
      expect(getByTestId('play-icon')).toBeTruthy();
    });
  });

  it('shows indicators for multiple images', () => {
    const { getByTestId } = render(
      <GymImageSlideshow
        images={mockImages}
        isVisible={true}
        height={200}
      />
    );
    
    // Should show indicators
    expect(getByTestId('indicators-container')).toBeTruthy();
    
    // Should have 3 indicators
    const indicators = getByTestId('indicators-container').children;
    expect(indicators).toHaveLength(3);
  });

  it('shows thumbnails for 5 or fewer images', () => {
    const { getByTestId } = render(
      <GymImageSlideshow
        images={mockImages}
        isVisible={true}
        height={200}
      />
    );
    
    // Should show thumbnails for 3 images
    expect(getByTestId('thumbnails-container')).toBeTruthy();
  });

  it('does not show thumbnails for more than 5 images', () => {
    const manyImages = [
      ...mockImages,
      ...mockImages,
      ...mockImages,
    ]; // 9 images total
    
    const { queryByTestId } = render(
      <GymImageSlideshow
        images={manyImages}
        isVisible={true}
        height={200}
      />
    );
    
    // Should not show thumbnails for more than 5 images
    expect(queryByTestId('thumbnails-container')).toBeNull();
  });
});
