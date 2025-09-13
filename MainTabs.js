// MainTabs.js
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import DashboardScreen from './screens/DashboardScreen';
import ReportScreen from './screens/ReportScreen';
import MyReportsScreen from './screens/MyReportsScreen';
import ProfileScreen from './screens/ProfileScreen';
import SocialFeedScreen from './screens/SocialFeedScreen';
import { MaterialIcons } from '@expo/vector-icons';
import app from './firebase';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import AuthScreen from './screens/AuthScreen';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  const [user, setUser] = React.useState(null);

  React.useEffect(() => {
    const auth = getAuth(app);
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return unsubscribe;
  }, []);

  if (!user) return <AuthScreen />;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName = 'help-outline';
          if (route.name === 'Dashboard') iconName = 'dashboard';
          else if (route.name === 'Report') iconName = 'report';
          else if (route.name === 'My Reports') iconName = 'assignment';
          else if (route.name === 'Social Feed') iconName = 'people';
          else if (route.name === 'Profile') iconName = 'person';
          return <MaterialIcons name={iconName} size={size || 24} color={color} />;
        },
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: { backgroundColor: '#fff', height: 62, paddingBottom: 6 },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Report" component={ReportScreen} />
      <Tab.Screen name="My Reports" component={MyReportsScreen} />
      <Tab.Screen name="Social Feed" component={SocialFeedScreen} />
      <Tab.Screen name="Profile">
        {() => <ProfileScreen user={user} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}