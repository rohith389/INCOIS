// screens/MyReportsScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import app from '../firebase';
import { getFirestore, collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const statusColors = {
  'Pending Review': '#facc15', // yellow
  'Verified': '#22c55e',       // green
  'Rejected': '#ef4444',       // red
};

export default function MyReportsScreen() {
  const [reports, setReports] = useState([]);

  useEffect(() => {
    const auth = getAuth(app);
    const db = getFirestore(app);
    const unsubscribe = auth.onAuthStateChanged(user => {
      if (user) {
        const q = query(collection(db, 'reports'), where('userId', '==', user.uid));
        const unsubReports = onSnapshot(q, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setReports(data);
        });
        return unsubReports;
      }
    });
    return unsubscribe;
  }, []);

  const deleteReport = async (id) => {
    Alert.alert(
      'Delete Report',
      'Are you sure you want to delete this report? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive', onPress: async () => {
            try {
              const db = getFirestore(app);
              await deleteDoc(doc(db, 'reports', id));
              Alert.alert('Deleted', 'Report deleted!');
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Submitted Reports</Text>
      <FlatList
        data={reports}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <View style={styles.reportItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eventType}>{item.eventType}</Text>
              <Text style={styles.location}>{item.locationName}</Text>
              <Text style={styles.date}>{item.timestamp?.toDate?.().toLocaleDateString?.() || ''}</Text>
              <Text style={[styles.status, { backgroundColor: statusColors[item.status] || '#d1d5db' }]}>
                {item.status}
              </Text>
            </View>
            <TouchableOpacity style={styles.deleteBtn} onPress={() => deleteReport(item.id)}>
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No reports submitted.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f1f5f9' },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  reportItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 12, elevation: 1 },
  eventType: { fontWeight: 'bold', fontSize: 16 },
  location: { color: '#555', fontSize: 14 },
  date: { color: '#888', fontSize: 13 },
  status: { color: '#222', fontWeight: 'bold', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4, alignSelf: 'flex-start' },
  deleteBtn: { marginLeft: 12, backgroundColor: '#ef4444', borderRadius: 6, padding: 8 },
  deleteText: { color: '#fff', fontWeight: 'bold' },
  empty: { color: '#888', textAlign: 'center', marginTop: 24 },
});