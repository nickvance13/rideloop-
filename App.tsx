import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import * as Location from 'expo-location';

// Phase 0: prove the pipeline — a map centered on the rider's location,
// built via EAS and installed on Nick's phone. Features come in Phase 1+.
export default function App() {
  const [region, setRegion] = useState({
    // Fox Cities, WI fallback until the first GPS fix arrives
    latitude: 44.2619,
    longitude: -88.4154,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [permissionDenied, setPermissionDenied] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setRegion((r) => ({
        ...r,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      }));
    })();
  }, []);

  return (
    <View style={styles.container}>
      <MapView style={styles.map} region={region} showsUserLocation />
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          {permissionDenied
            ? 'Location permission denied — enable it in Settings'
            : 'RideLoop — Phase 0 pipeline check'}
        </Text>
      </View>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  banner: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  bannerText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
