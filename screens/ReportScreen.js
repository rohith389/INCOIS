// screens/ReportScreen.js
import React, { useState, useRef, useEffect } from 'react';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import { View, Text, TextInput, Button, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ExpoCamera from 'expo-camera';
import { Modal } from 'react-native';
import app from '../firebase';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';
// Appwrite upload endpoint configuration (matches values used in user.html)
const APPWRITE_ENDPOINT = 'https://nyc.cloud.appwrite.io/v1';
const APPWRITE_PROJECT_ID = '68bbb82d002c4764a68b';
const APPWRITE_BUCKET_ID = '68bbb9e20001af1ba9bd';
import { getAuth } from 'firebase/auth';

const eventTypes = [
  'Tsunami', 'Storm Surge', 'High Waves', 'Swell Surge',
  'Coastal Flooding', 'Coastal Damage', 'Unusual Tide', 'Other'
];

export default function ReportScreen() {
  const [eventType, setEventType] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [media, setMedia] = useState(null);
  const [mediaName, setMediaName] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraPermission, setCameraPermission] = useState(null);
  const cameraRef = useRef(null);
  // Resolve Camera component defensively in case the import shape differs or module isn't available
  const CameraComp = ExpoCamera.Camera || ExpoCamera.default || ExpoCamera;
  const fetchLocation = async () => {
    setFetchingLocation(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Location permission is required to fetch your location.');
        setFetchingLocation(false);
        return;
      }
      let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      if (loc && loc.coords) {
        const lat = loc.coords.latitude;
        const lon = loc.coords.longitude;
        setLatitude(lat);
        setLongitude(lon);
        setLocation(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
      }
    } catch (e) {
      Alert.alert('Error', 'Could not fetch location.');
    }
    setFetchingLocation(false);
  };

  const pickImage = async () => {
    // Open in-app camera modal which keeps the app in foreground. This avoids Android/Expo-Go
    // behavior where launching the system camera can cause the host activity to be killed
    // and the app to reload when returning.
    // Request permission first and then open the modal.
    try {
      const { status } = await (ExpoCamera.requestCameraPermissionsAsync ? ExpoCamera.requestCameraPermissionsAsync() : (CameraComp.requestCameraPermissionsAsync ? CameraComp.requestCameraPermissionsAsync() : { status: 'granted' }));
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Camera permission is required to take a photo.');
        return;
      }
      setCameraPermission(true);
      setIsCameraOpen(true);
    } catch (e) {
      console.warn('pickImage (in-app) permission error:', e);
      Alert.alert('Error', `Could not access camera: ${e.message || String(e)}`);
    }
  };

  const closeCamera = () => {
    setIsCameraOpen(false);
  };

  const capturePhoto = async () => {
  if (!cameraRef.current) return Alert.alert('Error', 'Camera not ready');
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7, skipProcessing: true });
      if (photo && photo.uri) {
        setMedia(photo.uri);
        const parts = photo.uri.split('/');
        setMediaName(parts[parts.length - 1] || `photo_${Date.now()}.jpg`);
      }
    } catch (e) {
      console.warn('capturePhoto error:', e);
      Alert.alert('Error', `Could not capture photo: ${e.message || String(e)}`);
    } finally {
      setIsCameraOpen(false);
    }
  };

  // Fallback: use system camera via ImagePicker when in-app Camera component isn't renderable
  const pickImageFallback = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Camera permission is required to take a photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: false });
      let uri = null;
      if (result) {
        if (typeof result.cancelled === 'boolean') {
          if (!result.cancelled) uri = result.uri || (result.assets && result.assets[0] && result.assets[0].uri);
        } else if (result.assets && result.assets.length > 0) {
          uri = result.assets[0].uri;
        }
      }
      if (uri) {
        setMedia(uri);
        const parts = uri.split('/');
        setMediaName(parts[parts.length - 1] || `photo_${Date.now()}.jpg`);
      }
      setIsCameraOpen(false);
    } catch (e) {
      console.warn('pickImageFallback error:', e);
      Alert.alert('Error', `Could not capture photo: ${e.message || String(e)}`);
    }
  };

  // Convert local uri to Blob in React Native reliably
  const uriToBlob = (uri) => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = function () {
        resolve(xhr.response);
      };
      xhr.onerror = function (e) {
        reject(new TypeError('Network request failed'));
      };
      xhr.responseType = 'blob';
      xhr.open('GET', uri, true);
      xhr.send(null);
    });
  };

  const submitReport = async () => {
    if (!eventType || !location) {
      Alert.alert('Event type and location are required.');
      return;
    }
    setUploading(true);
    let mediaUrl = '';
    try {
      if (media) {
        // Upload to Appwrite Storage via REST API so files appear in the same Appwrite portal used by user.html
        try {
          // Convert local file uri to blob (works more reliably across Android/iOS)
          let fileBlob = null;
          try {
            fileBlob = await uriToBlob(media);
            console.log('uriToBlob succeeded', { size: fileBlob.size, type: fileBlob.type });
          } catch (blobErr) {
            console.warn('uriToBlob failed, attempting fetch(media) fallback', blobErr);
            try {
              const r = await fetch(media);
              fileBlob = await r.blob();
              console.log('fetch(media) blob fallback succeeded', { size: fileBlob.size, type: fileBlob.type });
            } catch (fbErr) {
              console.error('Both uriToBlob and fetch(media) failed', fbErr);
              throw fbErr;
            }
          }
          const name = mediaName || `report_${Date.now()}.jpg`;
          const formData = new FormData();
          // Preflight check to ensure Appwrite endpoint is reachable
          try {
            const pre = await fetch(APPWRITE_ENDPOINT, { method: 'GET' });
            console.log('Appwrite preflight status', pre.status);
          } catch (preErr) {
            console.error('Appwrite preflight failed', preErr);
            Alert.alert('Network error', `Cannot reach Appwrite endpoint: ${preErr.message || preErr}`);
            throw preErr;
          }
          // Try to provide file type if available
          try {
            formData.append('file', fileBlob, name);
          } catch (fdErr) {
            console.warn('FormData append failed', fdErr);
            // Attempt to create a Blob wrapper if needed
            formData.append('file', fileBlob);
          }
          // Upload to Appwrite
          let uploadRes = null;
          try {
            console.log('Starting Appwrite upload to', `${APPWRITE_ENDPOINT}/storage/buckets/${APPWRITE_BUCKET_ID}/files?fileId=unique()`);
            uploadRes = await fetch(`${APPWRITE_ENDPOINT}/storage/buckets/${APPWRITE_BUCKET_ID}/files?fileId=unique()`, {
              method: 'POST',
              headers: {
                'X-Appwrite-Project': APPWRITE_PROJECT_ID,
              },
              body: formData,
            });
          } catch (netErr) {
            console.error('Network error during Appwrite upload', netErr);
            throw netErr;
          }

          const rawText = await uploadRes.text();
          if (!uploadRes.ok) {
            // include server body for easier debugging
            throw new Error(`Appwrite upload failed: ${uploadRes.status} ${uploadRes.statusText} ${rawText}`);
          }

          let uploadJson = {};
          try { uploadJson = JSON.parse(rawText); } catch (e) { uploadJson = rawText; }
          const fileId = (uploadJson && (uploadJson.$id || uploadJson.id)) || uploadJson;
          // Construct a view URL for the uploaded file (requires same project header when fetched)
          mediaUrl = `${APPWRITE_ENDPOINT}/storage/buckets/${APPWRITE_BUCKET_ID}/files/${fileId}/view`;
        } catch (err) {
          console.warn('Appwrite upload error', err);
          throw err;
        }
      }

      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;
      await addDoc(collection(db, 'reports'), {
        eventType,
        locationName: location,
        latitude: latitude || null,
        longitude: longitude || null,
        description,
        mediaUrl,
        timestamp: serverTimestamp(),
        userId: user ? user.uid : '',
        userDisplayName: user ? (user.displayName || 'Anonymous') : 'Anonymous',
        status: 'Pending Review',
        verified: false,
      });
  setEventType('');
  setLocation('');
  setLatitude(null);
  setLongitude(null);
  setDescription('');
  setMedia(null);
      Alert.alert('Success', 'Report submitted for review!');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
    setUploading(false);
  };

  // Debug: test Appwrite endpoint connectivity
  const testAppwriteConnection = async () => {
    try {
      const res = await fetch(APPWRITE_ENDPOINT, { method: 'GET' });
      Alert.alert('Appwrite reachable', 'Status: ' + res.status);
    } catch (e) {
      Alert.alert('Appwrite unreachable', e.message || String(e));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#f3f6fa' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={{ flex: 1, backgroundColor: '#f3f6fa' }}>
      {/* Modern Header */}
      <View style={{
        backgroundColor: '#2563eb',
        paddingTop: 48,
        paddingBottom: 24,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        shadowColor: '#2563eb',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}>
        <MaterialIcons name="report" size={32} color="#fff" style={{ marginRight: 12 }} />
        <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 22, letterSpacing: 0.5 }}>Submit Hazard Report</Text>
      </View>

      {/* Card-style Form */}
      <View style={styles.formCard}>
        <Text style={styles.label}>Event Type</Text>
        <View style={styles.pickerRow}>
          {eventTypes.map(type => (
            <TouchableOpacity
              key={type}
              style={[styles.typeBtnModern, eventType === type && styles.typeBtnActiveModern]}
              onPress={() => setEventType(type)}
            >
              <MaterialIcons name={
                type === 'Tsunami' ? 'waves' :
                type === 'Storm Surge' ? 'water-damage' :
                type === 'High Waves' ? 'water' :
                type === 'Swell Surge' ? 'trending-up' :
                type === 'Coastal Flooding' ? 'flood' :
                type === 'Coastal Damage' ? 'warning' :
                type === 'Unusual Tide' ? 'device-thermostat' :
                'label'}
                size={18}
                color={eventType === type ? '#fff' : '#2563eb'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.typeTextModern, eventType === type && { color: '#fff', fontWeight: 'bold' }]}>{type}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Location</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <TextInput
            value={location}
            placeholder="Tap location icon to fetch"
            style={[styles.inputModern, { flex: 1, marginBottom: 0 }]}
            editable={false}
            pointerEvents="none"
          />
          <TouchableOpacity onPress={fetchLocation} style={{ marginLeft: 8, backgroundColor: '#2563eb', borderRadius: 8, padding: 8 }} disabled={fetchingLocation}>
            {fetchingLocation ? (
              <ActivityIndicator color="#fff" size={18} />
            ) : (
              <MaterialIcons name="my-location" size={22} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.label}>Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Describe what you are observing..."
          style={styles.inputModern}
          multiline
        />
        <TouchableOpacity onPress={pickImage} style={styles.mediaBtnModern}>
          <MaterialIcons name={media ? 'photo-camera' : 'add-a-photo'} size={20} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.mediaBtnTextModern}>{media ? 'Change Photo' : 'Capture Photo'}</Text>
        </TouchableOpacity>

  {/* Camera now uses system camera via ImagePicker.launchCameraAsync */}
        {media && <Image source={{ uri: media }} style={styles.mediaPreviewModern} />}
  <TouchableOpacity
          style={[styles.submitBtnModern, uploading && { backgroundColor: '#a5b4fc' }]}
          onPress={submitReport}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnTextModern}>Submit Report</Text>
          )}
        </TouchableOpacity>
        {/* Debug: Appwrite connectivity test button */}
        <TouchableOpacity onPress={testAppwriteConnection} style={{ backgroundColor: '#e0e7ef', borderRadius: 8, padding: 12, marginTop: 10, alignSelf: 'center' }}>
          <Text style={{ color: '#2563eb', fontWeight: 'bold' }}>Test Appwrite Connection</Text>
        </TouchableOpacity>
  </View>
  </View>
  </ScrollView>
      {/* In-app camera modal to avoid launching external camera app */}
      <Modal visible={isCameraOpen} animationType="slide" onRequestClose={closeCamera}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          {typeof CameraComp === 'function' || (CameraComp && (CameraComp.prototype || CameraComp.displayName)) ? (
            <>
              <CameraComp
                ref={cameraRef}
                style={{ flex: 1 }}
                type={(CameraComp.Constants && CameraComp.Constants.Type && CameraComp.Constants.Type.back) || (ExpoCamera.CameraType && ExpoCamera.CameraType.back) || undefined}
                ratio="16:9"
              />
              <View style={{ position: 'absolute', top: 36, left: 16 }}>
                <TouchableOpacity onPress={closeCamera} style={{ backgroundColor: 'rgba(0,0,0,0.4)', padding: 8, borderRadius: 8 }}>
                  <MaterialIcons name="close" size={28} color="#fff" />
                </TouchableOpacity>
              </View>
              <View style={{ position: 'absolute', bottom: 36, left: 0, right: 0, alignItems: 'center' }}>
                <TouchableOpacity onPress={capturePhoto} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#ff5252' }} />
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
              <Text style={{ color: '#fff', marginBottom: 16, textAlign: 'center' }}>
                In-app camera component is unavailable on this device. You can use the system camera as a fallback.
              </Text>
              <TouchableOpacity onPress={pickImageFallback} style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8 }}>
                <Text style={{ color: '#000', fontWeight: 'bold' }}>Open System Camera</Text>
              </TouchableOpacity>
              <View style={{ height: 18 }} />
              <TouchableOpacity onPress={closeCamera} style={{ padding: 8 }}>
                <Text style={{ color: '#fff' }}>Close</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    margin: 18,
    padding: 20,
    shadowColor: '#2563eb',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: {
    fontWeight: 'bold',
    color: '#2563eb',
    marginTop: 10,
    marginBottom: 4,
    fontSize: 15,
  },
  pickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
    gap: 8,
  },
  typeBtnModern: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0e7ef',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 6,
    marginRight: 8,
  },
  typeBtnActiveModern: {
    backgroundColor: '#2563eb',
  },
  typeTextModern: {
    color: '#2563eb',
    fontSize: 15,
  },
  inputModern: {
    backgroundColor: '#f3f6fa',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e7ef',
    fontSize: 15,
  },
  mediaBtnModern: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 8,
    padding: 12,
    marginVertical: 10,
    alignSelf: 'flex-start',
  },
  mediaBtnTextModern: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  mediaPreviewModern: {
    width: 200,
    height: 200,
    borderRadius: 10,
    alignSelf: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e7ef',
  },
  submitBtnModern: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 2,
  },
  submitBtnTextModern: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
});