// screens/ProfileScreen.js
import React from 'react';
import app from '../firebase';
import { getAuth, signOut } from 'firebase/auth';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

export default function ProfileScreen({ user }) {
  const safeUser = user || {};
  const handleLogout = async () => {
    try {
      const auth = getAuth(app);
      await signOut(auth);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const displayName = safeUser.displayName || (safeUser.isAnonymous ? 'Anonymous Reporter' : 'User');
  const email = safeUser.email || 'No email provided';
  const initials = (displayName || email || 'CR').substring(0, 2).toUpperCase();
  const memberSince = safeUser.metadata && safeUser.metadata.creationTime ? new Date(safeUser.metadata.creationTime).toDateString() : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header} />
      <View style={styles.content}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.email}>{email}</Text>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>User ID</Text>
              <Text style={styles.infoValue}>{safeUser.uid || '-'}</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Auth</Text>
              <Text style={styles.infoValue}>{safeUser.isAnonymous ? 'Anonymous' : 'Email'}</Text>
            </View>
          </View>
          <View style={[styles.infoRow, { marginTop: 12 }]}> 
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>{memberSince || '-'}</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Reports</Text>
              <Text style={styles.infoValue}>—</Text>
            </View>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.editBtn} onPress={() => Alert.alert('Edit', 'Edit profile not implemented yet')}>
            <MaterialIcons name="edit" size={18} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.editText}>Edit Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <MaterialIcons name="logout" size={18} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f3f6fb' },
  header: { height: 140, backgroundColor: '#2563eb', borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  content: { paddingHorizontal: 20, alignItems: 'center', marginTop: -40 },
  avatarWrap: { width: 100, height: 100, borderRadius: 50, overflow: 'visible', marginBottom: 10 },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6 },
  avatarText: { color: '#2563eb', fontSize: 34, fontWeight: '900' },
  name: { fontSize: 20, fontWeight: 'bold', marginTop: 6, color: '#0f172a' },
  email: { color: '#475569', marginBottom: 12 },
  infoCard: { width: '100%', backgroundColor: '#fff', borderRadius: 14, padding: 16, marginTop: 12, shadowColor: '#2563eb', shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  infoBlock: { flex: 1, alignItems: 'flex-start' },
  infoLabel: { fontSize: 12, color: '#64748b' },
  infoValue: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  actionsRow: { flexDirection: 'row', marginTop: 18, width: '100%', justifyContent: 'space-between' },
  editBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#10b981', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 10, flex: 1, marginRight: 8, justifyContent: 'center' },
  editText: { color: '#fff', fontWeight: '700' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ef4444', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 10, flex: 1, marginLeft: 8, justifyContent: 'center' },
  logoutText: { color: '#fff', fontWeight: '700' },
});