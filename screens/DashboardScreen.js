// screens/DashboardScreen.js
import app from '../firebase';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { Dimensions, FlatList, StyleSheet, Text, TouchableOpacity, View, Modal, Pressable, Image, Platform } from 'react-native';
import * as RNMaps from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';

const eventColors = {
  'Tsunami': 'red',
  'High Waves': 'blue',
  'Storm Surge': 'yellow',
  'Coastal Flooding': 'purple',
  'Default': 'gray',
};

export default function DashboardScreen() {
  const [reports, setReports] = useState([]);
  const [filterVisible, setFilterVisible] = useState(false);
  const [selectedType, setSelectedType] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedHazard, setSelectedHazard] = useState(null);
  const mapRef = useRef(null);
  const insets = useSafeAreaInsets ? useSafeAreaInsets() : { top: 0 };

  useEffect(() => {
    const db = getFirestore(app);
    const q = query(collection(db, 'reports'), where('verified', '==', true));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setReports(data);
    });
    return unsubscribe;
  }, []);

  const focusMarker = (lat, lng) => {
    try {
      const region = {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 1,
        longitudeDelta: 1,
      };
      if (mapRef.current) {
        if (mapRef.current.animateToRegion) mapRef.current.animateToRegion(region, 1000);
        else if (mapRef.current.animateCamera) mapRef.current.animateCamera({ center: { latitude: lat, longitude: lng }, zoom: 10 }, { duration: 1000 });
      }
    } catch (e) {
      console.warn('focusMarker error', e);
    }
  };

  // Get unique hazard types for filter
  const hazardTypes = Array.from(new Set(reports.map(r => r.eventType))).filter(Boolean);
  // Get unique dates (YYYY-MM-DD) for filter
  const dateOptions = Array.from(new Set(reports.map(r => {
    if (!r.timestamp || !r.timestamp.toDate) return null;
    const d = r.timestamp.toDate();
    return d.toISOString().slice(0, 10);
  }))).filter(Boolean);

  let filteredReports = reports;
  if (selectedType) filteredReports = filteredReports.filter(r => r.eventType === selectedType);
  if (selectedDate) filteredReports = filteredReports.filter(r => {
    if (!r.timestamp || !r.timestamp.toDate) return false;
    const d = r.timestamp.toDate();
    return d.toISOString().slice(0, 10) === selectedDate;
  });

  // Defensive MapView/Marker components from react-native-maps
  const MapViewComp = RNMaps.MapView || RNMaps.default || RNMaps;
  const MarkerComp = RNMaps.Marker || (RNMaps.default && RNMaps.default.Marker) || RNMaps;
  const initialRegion = (filteredReports && filteredReports.length > 0 && filteredReports[0].latitude) ? {
    latitude: filteredReports[0].latitude,
    longitude: filteredReports[0].longitude,
    latitudeDelta: 2,
    longitudeDelta: 2,
  } : { latitude: 11.0, longitude: 79.0, latitudeDelta: 20, longitudeDelta: 20 };

  const [mapStatus, setMapStatus] = useState('checking');

  useEffect(() => {
    try {
      
      const available = !!(MapViewComp && (typeof MapViewComp === 'function' || MapViewComp.prototype));
      setMapStatus(available ? 'available' : 'unavailable');
    } catch (e) {
      console.warn('Map diagnostic error', e);
      setMapStatus('error');
    }
  }, []);

  const [showWebMap, setShowWebMap] = useState(false);

  const buildWebMapHtml = () => {
    const markers = filteredReports.filter(r => r.latitude && r.longitude).map(r => ({ id: r.id, lat: r.latitude, lng: r.longitude, title: r.eventType, desc: r.locationName }));
    const markersJson = JSON.stringify(markers);
    const lat = initialRegion.latitude || 11.0;
    const lng = initialRegion.longitude || 79.0;
    return `<!doctype html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>html,body,#map{height:100%;margin:0;padding:0}</style>
    </head>
    <body>
      <div id="map"></div>
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <script>
        const markers = ${markersJson};
        const map = L.map('map').setView([${lat}, ${lng}], 6);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);
        markers.forEach(m => {
          L.marker([m.lat, m.lng]).addTo(map).bindPopup('<b>'+m.title+'</b><br/>'+m.desc);
        });
      </script>
    </body>
    </html>`;
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f3f6fa' }}>
      {/* Modern Header */}
      <View style={{
        backgroundColor: '#2563eb',
        paddingTop: (insets && insets.top ? insets.top : 24) + 16,
        paddingBottom: 24,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        shadowColor: '#2563eb',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <MaterialIcons name="waves" size={32} color="#fff" style={{ marginRight: 10 }} />
          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 22, letterSpacing: 0.5 }}>Live Hazard Reports</Text>
        </View>
        <TouchableOpacity onPress={() => setFilterVisible(true)} style={{ backgroundColor: '#fff', borderRadius: 20, padding: 6, elevation: 2 }}>
          <MaterialIcons name="filter-list" size={26} color="#2563eb" />
        </TouchableOpacity>
      </View>

      {/* Feed List */}
      {/* WebView Leaflet map (works in Expo Go) */}
      <View style={{ width: '94%', alignSelf: 'center', marginTop: 18, marginBottom: 10 }}>
        <View style={{ alignSelf: 'center', marginBottom: 8 }}>
          <Text style={{ color: '#0f172a', fontWeight: '700' }}>Map (Web fallback)</Text>
        </View>
        <View style={{ height: 220, borderRadius: 18, overflow: 'hidden', elevation: 2 }}>
          <WebView originWhitelist={["*"]} source={{ html: buildWebMapHtml() }} style={{ flex: 1 }} />
        </View>
      </View>

  <View style={{ flex: 1, paddingHorizontal: 10, paddingTop: 8 }}>
        <FlatList
          data={filteredReports}
          keyExtractor={item => item.id}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.reportCard}
              activeOpacity={0.85}
              onPress={() => {
                focusMarker(item.latitude, item.longitude);
                setSelectedHazard(item);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[styles.dot, { backgroundColor: eventColors[item.eventType] || eventColors.Default, marginRight: 12 }]} />
                <Text style={styles.eventType}>{item.eventType}</Text>
                {item.status === 'Active' && (
                  <MaterialIcons name="warning" size={18} color="#ef4444" style={{ marginLeft: 6 }} />
                )}
              </View>
              <Text style={styles.location}>{item.locationName}</Text>
              <Text style={styles.time}>{item.timestamp?.toDate?.().toLocaleString?.() || ''}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No verified reports match filters.</Text>}
        />
      </View>

      {/* Floating button: open web-map fallback for Expo Go */}
      <TouchableOpacity onPress={() => setShowWebMap(true)} style={{ position: 'absolute', right: 22, top: 110, backgroundColor: '#fff', padding: 10, borderRadius: 10, elevation: 6 }}>
        <MaterialIcons name="public" size={22} color="#2563eb" />
      </TouchableOpacity>

      <Modal visible={showWebMap} animationType="slide" onRequestClose={() => setShowWebMap(false)}>
        <View style={{ flex: 1 }}>
          <View style={{ height: 60, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
            <TouchableOpacity onPress={() => setShowWebMap(false)} style={{ position: 'absolute', left: 12 }}>
              <MaterialIcons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Map (Web fallback)</Text>
          </View>
          <WebView originWhitelist={["*"]} source={{ html: buildWebMapHtml() }} style={{ flex: 1 }} />
        </View>
      </Modal>

      {/* Hazard Details Modal */}
      <Modal
        visible={!!selectedHazard}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedHazard(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={styles.hazardDetailCardModern}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={styles.hazardDetailTitle}>{selectedHazard?.eventType}</Text>
              <Pressable onPress={() => setSelectedHazard(null)}>
                <MaterialIcons name="close" size={24} color="#2563eb" />
              </Pressable>
            </View>
            {selectedHazard?.mediaUrl ? (
              <Image source={{ uri: selectedHazard.mediaUrl }} style={styles.hazardImage} resizeMode="cover" />
            ) : (
              <View style={{ height: 120, backgroundColor: '#e0e7ef', borderRadius: 10, marginBottom: 10, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialIcons name="image" size={48} color="#b0b8c1" />
              </View>
            )}
            <Text style={styles.hazardDetailLabel}>Location</Text>
            <Text style={styles.hazardDetailValue}>{selectedHazard?.locationName}</Text>
            <Text style={styles.hazardDetailLabel}>Description</Text>
            <Text style={styles.hazardDetailValue}>{selectedHazard?.description || 'No description'}</Text>
            <Text style={styles.hazardDetailLabel}>Reported At</Text>
            <Text style={styles.hazardDetailValue}>{selectedHazard?.timestamp?.toDate?.().toLocaleString?.() || ''}</Text>
            <Text style={styles.hazardDetailLabel}>Status</Text>
            <Text style={styles.hazardDetailValue}>{selectedHazard?.status || 'N/A'}</Text>
          </View>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal
        visible={filterVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContentModern}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <Text style={styles.modalTitle}>Filter Options</Text>
              <Pressable onPress={() => setFilterVisible(false)}>
                <MaterialIcons name="close" size={26} color="#2563eb" />
              </Pressable>
            </View>
            <Text style={styles.filterSectionTitle}>Hazard Type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity
                style={[styles.filterOptionModern, !selectedType && styles.filterOptionActiveModern]}
                onPress={() => setSelectedType(null)}
              >
                <MaterialIcons name="list" size={18} color={!selectedType ? '#fff' : '#2563eb'} />
                <Text style={[styles.filterOptionText, !selectedType && { color: '#fff' }]}>All</Text>
              </TouchableOpacity>
              {hazardTypes.map(type => (
                <TouchableOpacity
                  key={type}
                  style={[styles.filterOptionModern, selectedType === type && styles.filterOptionActiveModern]}
                  onPress={() => setSelectedType(type)}
                >
                  <MaterialIcons name="label" size={18} color={selectedType === type ? '#fff' : '#2563eb'} />
                  <Text style={[styles.filterOptionText, selectedType === type && { color: '#fff' }]}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.filterSectionTitle}>Date</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity
                style={[styles.filterOptionModern, !selectedDate && styles.filterOptionActiveModern]}
                onPress={() => setSelectedDate(null)}
              >
                <MaterialIcons name="calendar-today" size={18} color={!selectedDate ? '#fff' : '#2563eb'} />
                <Text style={[styles.filterOptionText, !selectedDate && { color: '#fff' }]}>All</Text>
              </TouchableOpacity>
              {dateOptions.map(date => (
                <TouchableOpacity
                  key={date}
                  style={[styles.filterOptionModern, selectedDate === date && styles.filterOptionActiveModern]}
                  onPress={() => setSelectedDate(date)}
                >
                  <MaterialIcons name="event" size={18} color={selectedDate === date ? '#fff' : '#2563eb'} />
                  <Text style={[styles.filterOptionText, selectedDate === date && { color: '#fff' }]}>{date}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hazardImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: '#e0e7ef',
  },
  filterSectionTitle: {
    fontWeight: 'bold',
    color: '#2563eb',
    marginTop: 16,
    marginBottom: 4,
    fontSize: 15,
    alignSelf: 'flex-start',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#fff',
    zIndex: 2,
  },
  filterIconBtn: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: '#e0e7ef',
  },
  map: { width: '100%', height: Dimensions.get('window').height * 0.4 },
  feedContainer: { flex: 1, backgroundColor: '#fff', padding: 12 },
  feedTitle: { fontWeight: 'bold', fontSize: 18, marginBottom: 8 },
  feedItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 8 },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 10, marginTop: 6 },
  eventType: { fontWeight: 'bold', fontSize: 15 },
  location: { color: '#555', fontSize: 13 },
  time: { color: '#888', fontSize: 12 },
  empty: { color: '#888', textAlign: 'center', marginTop: 24 },
  reportCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#2563eb',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e0e7ef',
  },
  hazardDetailCardModern: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 22,
    width: '100%',
    maxWidth: 370,
    shadowColor: '#2563eb',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  modalContentModern: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 26,
    width: 320,
    alignItems: 'center',
    shadowColor: '#2563eb',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  filterOptionModern: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginBottom: 8,
    marginRight: 8,
  },
  filterOptionActiveModern: {
    backgroundColor: '#2563eb',
  },
  hazardDetailTitle: {
    fontWeight: 'bold',
    fontSize: 18,
    color: '#2563eb',
    marginBottom: 6,
  },
  hazardDetailLabel: {
    fontWeight: 'bold',
    color: '#64748b',
    marginTop: 6,
  },
  hazardDetailValue: {
    color: '#222',
    marginBottom: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: 280,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  modalTitle: {
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 16,
    color: '#2563eb',
  },
  filterOption: {
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  filterOptionActive: {
    backgroundColor: '#2563eb',
  },
  filterOptionText: {
    color: '#222',
    fontWeight: 'bold',
    fontSize: 15,
  },
});