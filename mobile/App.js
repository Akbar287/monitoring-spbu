import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthContext';
import RootNavigator from './src/navigation/RootNavigator';
import { TemaProvider } from './src/theme';

export default function App() {
    return (
        <SafeAreaProvider>
            <TemaProvider>
                <AuthProvider>
                    <StatusBar style="light" />
                    <RootNavigator />
                </AuthProvider>
            </TemaProvider>
        </SafeAreaProvider>
    );
}
