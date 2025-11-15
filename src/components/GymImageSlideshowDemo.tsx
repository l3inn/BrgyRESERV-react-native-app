import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import GymImageSlideshow from './GymImageSlideshow';
import { GymImage } from '../types';

// Sample data for demonstration
const sampleImages: GymImage[] = [
  {
    id: '1',
    url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=600&fit=crop',
    name: 'Gymnasium Exterior',
    uploadedAt: new Date(),
    isPrimary: true,
  },
  {
    id: '2',
    url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=600&fit=crop',
    name: 'Basketball Court',
    uploadedAt: new Date(),
    isPrimary: false,
  },
  {
    id: '3',
    url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=600&fit=crop',
    name: 'Equipment Area',
    uploadedAt: new Date(),
    isPrimary: false,
  },
  {
    id: '4',
    url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=600&fit=crop',
    name: 'Seating Area',
    uploadedAt: new Date(),
    isPrimary: false,
  },
];

const singleImage: GymImage[] = [
  {
    id: '1',
    url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=600&fit=crop',
    name: 'Single Gym Image',
    uploadedAt: new Date(),
    isPrimary: true,
  },
];

const GymImageSlideshowDemo: React.FC = () => {
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Gym Image Slideshow Demo</Text>
      
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Multiple Images (Auto-play enabled)</Text>
        <GymImageSlideshow
          images={sampleImages}
          isVisible={true}
          height={250}
          autoPlay={true}
          autoPlayInterval={3000}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Single Image (No controls)</Text>
        <GymImageSlideshow
          images={singleImage}
          isVisible={true}
          height={200}
          autoPlay={false}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Multiple Images (Auto-play disabled)</Text>
        <GymImageSlideshow
          images={sampleImages}
          isVisible={true}
          height={250}
          autoPlay={false}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>No Images (Placeholder)</Text>
        <GymImageSlideshow
          images={[]}
          isVisible={true}
          height={200}
          autoPlay={false}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Gym Under Maintenance</Text>
        <GymImageSlideshow
          images={sampleImages}
          isVisible={false}
          height={250}
          autoPlay={true}
          autoPlayInterval={4000}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 24,
    textAlign: 'center',
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
});

export default GymImageSlideshowDemo;
