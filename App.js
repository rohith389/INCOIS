// App.js

import { NavigationContainer } from '@react-navigation/native';
import MainTabs from './MainTabs';
import { LogBox } from 'react-native';

LogBox.ignoreLogs(['Setting a timer']);

export default function App() {
  return (
    <NavigationContainer>
      <MainTabs />
    </NavigationContainer>
  );
}