# Custom Markers Implementation Guide

## Method 1: Using Custom Images (Most Professional)

### Step 1: Create Marker Images
Create PNG images for each marker type:
- `gym-available.png` (Green marker with fitness icon)
- `gym-closed.png` (Red marker with X icon)
- `gym-maintenance.png` (Gray marker with wrench icon)
- `gym-unavailable.png` (Orange marker with warning icon)

### Step 2: Place Images in Assets
```
BrgyRESERVMobile/
├── src/
│   └── assets/
│       └── markers/
│           ├── gym-available.png
│           ├── gym-closed.png
│           ├── gym-maintenance.png
│           └── gym-unavailable.png
```

### Step 3: Use in Marker Component
```tsx
<Marker
  coordinate={{ latitude: lat, longitude: lng }}
  image={require('../../assets/markers/gym-available.png')}
  title={gym.name}
  description={gym.barangay}
/>
```

## Method 2: Using React Native Views (Advanced)

### Step 1: Create Custom Marker Component
```tsx
const CustomMarker = ({ gym, availability }) => {
  const getMarkerStyle = () => {
    switch (availability.status) {
      case 'available':
        return { backgroundColor: '#10B981' };
      case 'closed':
        return { backgroundColor: '#EF4444' };
      case 'maintenance':
        return { backgroundColor: '#6B7280' };
      default:
        return { backgroundColor: '#3B82F6' };
    }
  };

  return (
    <View style={[styles.customMarker, getMarkerStyle()]}>
      <Icon name="fitness-center" size={20} color="white" />
    </View>
  );
};
```

### Step 2: Use in Marker
```tsx
<Marker coordinate={{ latitude: lat, longitude: lng }}>
  <CustomMarker gym={gym} availability={availability} />
</Marker>
```

## Method 3: Using Base64 Encoded Images

### Step 1: Convert Images to Base64
```javascript
// Convert your marker images to base64 strings
const availableMarkerBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...';
```

### Step 2: Use in Marker
```tsx
<Marker
  coordinate={{ latitude: lat, longitude: lng }}
  image={{ uri: availableMarkerBase64 }}
/>
```

## Method 4: Using SVG Markers (Most Flexible)

### Step 1: Install react-native-svg
```bash
npm install react-native-svg
```

### Step 2: Create SVG Marker Component
```tsx
import Svg, { Circle, Path } from 'react-native-svg';

const GymMarker = ({ status, size = 40 }) => {
  const getColor = () => {
    switch (status) {
      case 'available': return '#10B981';
      case 'closed': return '#EF4444';
      case 'maintenance': return '#6B7280';
      default: return '#3B82F6';
    }
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 40 50">
      <Path
        d="M20 0C8.954 0 0 8.954 0 20c0 20 20 30 20 30s20-10 20-30C40 8.954 31.046 0 20 0z"
        fill={getColor()}
      />
      <Circle cx="20" cy="20" r="8" fill="white" />
      <Path
        d="M16 16h8v8h-8z"
        fill={getColor()}
      />
    </Svg>
  );
};
```

## Method 5: Using Marker Clustering (For Many Markers)

### Step 1: Install react-native-super-cluster
```bash
npm install react-native-super-cluster
```

### Step 2: Implement Clustering
```tsx
import SuperCluster from 'react-native-super-cluster';

const MapWithClusters = ({ gyms }) => {
  const [clusters, setClusters] = useState([]);

  useEffect(() => {
    const cluster = new SuperCluster({
      radius: 50,
      maxZoom: 16,
    });
    
    const points = gyms.map(gym => ({
      latitude: gym.latitude,
      longitude: gym.longitude,
      gym: gym,
    }));
    
    cluster.load(points);
    setClusters(cluster.getClusters([-180, -90, 180, 90], 10));
  }, [gyms]);

  return (
    <MapView>
      {clusters.map((cluster, index) => (
        <Marker
          key={index}
          coordinate={{
            latitude: cluster.latitude,
            longitude: cluster.longitude,
          }}
        >
          {cluster.pointCount > 1 ? (
            <ClusterMarker count={cluster.pointCount} />
          ) : (
            <GymMarker gym={cluster.gym} />
          )}
        </Marker>
      ))}
    </MapView>
  );
};
```

## Best Practices

1. **Image Size**: Keep marker images small (40x40px or 60x60px)
2. **Performance**: Use image markers for better performance
3. **Accessibility**: Ensure markers are visible on different map styles
4. **Clustering**: Use clustering for maps with many markers
5. **Fallbacks**: Always provide fallback markers for missing images

## Current Implementation

The current implementation uses `pinColor` which is the simplest approach and works well for basic customization. For more advanced custom markers, use Method 1 (Custom Images) or Method 2 (React Native Views).
