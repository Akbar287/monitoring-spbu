import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { boleh, tabUntuk } from '../auth/izin';
import { GRUP } from '../master/registry';
import { useAuth } from '../auth/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import BerandaScreen from '../screens/BerandaScreen';
import JadwalScreen from '../screens/JadwalScreen';
import JadwalDetailScreen from '../screens/JadwalDetailScreen';
import AbsenMasukScreen from '../screens/AbsenMasukScreen';
import NotifikasiScreen from '../screens/NotifikasiScreen';
import ProfilScreen from '../screens/ProfilScreen';
import GantiPasswordScreen from '../screens/GantiPasswordScreen';
import MasterHomeScreen from '../screens/master/MasterHomeScreen';
import MasterListScreen from '../screens/master/MasterListScreen';
import MasterDetailScreen from '../screens/master/MasterDetailScreen';
import MasterFormScreen from '../screens/master/MasterFormScreen';
import LampiranScreen from '../screens/master/LampiranScreen';
import MemberRelasiScreen from '../screens/master/MemberRelasiScreen';
import ProcurementHomeScreen from '../screens/procurement/ProcurementHomeScreen';
import ProcurementListScreen from '../screens/procurement/ProcurementListScreen';
import DokumenScreen from '../screens/procurement/DokumenScreen';
import BarisFormScreen from '../screens/procurement/BarisFormScreen';
import PajakFormScreen from '../screens/procurement/PajakFormScreen';
import RencanaBaruScreen from '../screens/procurement/RencanaBaruScreen';
import PembayaranScreen from '../screens/procurement/PembayaranScreen';
import PembayaranFormScreen from '../screens/procurement/PembayaranFormScreen';
import Ms2Screen from '../screens/procurement/Ms2Screen';
import KitirScreen from '../screens/procurement/KitirScreen';
import { AntrianScreen, MuatanScreen } from '../screens/procurement/MuatanScreen';
import { ValidasiScreen, BuktiScreen } from '../screens/persediaan/ValidasiScreen';
import DeliveryScreen from '../screens/procurement/DeliveryScreen';
import LoFormScreen from '../screens/procurement/LoFormScreen';
import PersediaanHomeScreen from '../screens/persediaan/PersediaanHomeScreen';
import MonitoringScreen from '../screens/persediaan/MonitoringScreen';
import VolumeDombakScreen from '../screens/persediaan/VolumeDombakScreen';
import MonitoringDetailScreen from '../screens/persediaan/MonitoringDetailScreen';
import MonitoringRiwayatScreen from '../screens/persediaan/MonitoringRiwayatScreen';
import StokTakingScreen from '../screens/persediaan/StokTakingScreen';
import StokTakingFormScreen from '../screens/persediaan/StokTakingFormScreen';
import DokumenDetailScreen from '../screens/persediaan/DokumenDetailScreen';
import PenerimaanScreen from '../screens/persediaan/PenerimaanScreen';
import PenerimaanFormScreen from '../screens/persediaan/PenerimaanFormScreen';
import PenerimaanDetailScreen from '../screens/persediaan/PenerimaanDetailScreen';
import StokTransferScreen from '../screens/persediaan/StokTransferScreen';
import StokTransferFormScreen from '../screens/persediaan/StokTransferFormScreen';
import StokTransferDetailScreen from '../screens/persediaan/StokTransferDetailScreen';
import StokSummaryScreen from '../screens/persediaan/StokSummaryScreen';
import TotalisatorScreen from '../screens/totalisator/TotalisatorScreen';
import TotalisatorFormScreen from '../screens/totalisator/TotalisatorFormScreen';
import TotalisatorDetailScreen from '../screens/totalisator/TotalisatorDetailScreen';
import SetoranScreen from '../screens/setoran/SetoranScreen';
import SetoranFormScreen from '../screens/setoran/SetoranFormScreen';
import SetoranDetailScreen from '../screens/setoran/SetoranDetailScreen';
import PenarikanFormScreen from '../screens/setoran/PenarikanFormScreen';
import LaporanScreen from '../screens/financial/LaporanScreen';
import BukuBesarScreen from '../screens/financial/BukuBesarScreen';
import JurnalUmumScreen from '../screens/financial/JurnalUmumScreen';
import JurnalDetailScreen from '../screens/financial/JurnalDetailScreen';
import CoaScreen from '../screens/financial/CoaScreen';
import { OpsiProvider } from '../master/OpsiContext';
import { IkonTimbul } from '../components/Dimensi';
import { useTata } from '../components/Tata';
import { LEBAR_REL } from '../utils/tata';
import { useTema, buatGaya } from '../theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function BerandaStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="BerandaUtama" component={BerandaScreen} />
            <Stack.Screen name="Notifikasi" component={NotifikasiScreen} />
        </Stack.Navigator>
    );
}

function ProcurementStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="ProcurementHome" component={ProcurementHomeScreen} />
            <Stack.Screen name="ProcurementList" component={ProcurementListScreen} />
            <Stack.Screen name="RencanaBaru" component={RencanaBaruScreen} />
            <Stack.Screen name="Dokumen" component={DokumenScreen} />
            <Stack.Screen name="BarisForm" component={BarisFormScreen} />
            <Stack.Screen name="PajakForm" component={PajakFormScreen} />
            <Stack.Screen name="Pembayaran" component={PembayaranScreen} />
            <Stack.Screen name="PembayaranForm" component={PembayaranFormScreen} />
            <Stack.Screen name="Ms2" component={Ms2Screen} />
            <Stack.Screen name="Kitir" component={KitirScreen} />
            <Stack.Screen name="Antrian" component={AntrianScreen} />
            <Stack.Screen name="Muatan" component={MuatanScreen} />
            <Stack.Screen name="Delivery" component={DeliveryScreen} />
            <Stack.Screen name="LoForm" component={LoFormScreen} />
        </Stack.Navigator>
    );
}

function JadwalStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="JadwalDaftar" component={JadwalScreen} />
            <Stack.Screen name="JadwalDetail" component={JadwalDetailScreen} />
            <Stack.Screen name="AbsenMasuk" component={AbsenMasukScreen} />
        </Stack.Navigator>
    );
}

function PersediaanStack() {
    return (
        // header bawaan dimatikan seperti stack lain — judul & tombol kembali
        // disediakan komponen Halaman
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="PersediaanHome" component={PersediaanHomeScreen} />
            <Stack.Screen name="Monitoring" component={MonitoringScreen} />
            <Stack.Screen name="VolumeDombak" component={VolumeDombakScreen} />
            <Stack.Screen name="MonitoringDetail" component={MonitoringDetailScreen} />
            <Stack.Screen name="MonitoringRiwayat" component={MonitoringRiwayatScreen} />
            <Stack.Screen name="StokTaking" component={StokTakingScreen} />
            <Stack.Screen name="StokTakingForm" component={StokTakingFormScreen} />
            <Stack.Screen name="StokTakingDetail" component={DokumenDetailScreen} />
            <Stack.Screen name="Validasi" component={ValidasiScreen} />
            <Stack.Screen name="Bukti" component={BuktiScreen} />
            <Stack.Screen name="Penerimaan" component={PenerimaanScreen} />
            <Stack.Screen name="PenerimaanForm" component={PenerimaanFormScreen} />
            <Stack.Screen name="PenerimaanDetail" component={PenerimaanDetailScreen} />
            <Stack.Screen name="StokTransfer" component={StokTransferScreen} />
            <Stack.Screen name="StokTransferForm" component={StokTransferFormScreen} />
            <Stack.Screen name="StokTransferDetail" component={StokTransferDetailScreen} />
            <Stack.Screen name="StokSummary" component={StokSummaryScreen} />
            <Stack.Screen name="Totalisator" component={TotalisatorScreen} />
            <Stack.Screen name="TotalisatorForm" component={TotalisatorFormScreen} />
            <Stack.Screen name="TotalisatorDetail" component={TotalisatorDetailScreen} />
            <Stack.Screen name="Setoran" component={SetoranScreen} />
            <Stack.Screen name="SetoranForm" component={SetoranFormScreen} />
            <Stack.Screen name="SetoranDetail" component={SetoranDetailScreen} />
            <Stack.Screen name="PenarikanForm" component={PenarikanFormScreen} />
        </Stack.Navigator>
    );
}

function MasterStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MasterHome" component={MasterHomeScreen} />
            <Stack.Screen name="MasterList" component={MasterListScreen} />
            <Stack.Screen name="MasterDetail" component={MasterDetailScreen} />
            <Stack.Screen name="MasterForm" component={MasterFormScreen} />
            <Stack.Screen name="Lampiran" component={LampiranScreen} />
            <Stack.Screen name="MemberRelasi" component={MemberRelasiScreen} />
            <Stack.Screen name="Laporan" component={LaporanScreen} />
            <Stack.Screen name="BukuBesar" component={BukuBesarScreen} />
            <Stack.Screen name="JurnalUmum" component={JurnalUmumScreen} />
            <Stack.Screen name="JurnalDetail" component={JurnalDetailScreen} />
            <Stack.Screen name="Coa" component={CoaScreen} />
        </Stack.Navigator>
    );
}

function ProfilStack() {
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="ProfilUtama" component={ProfilScreen} />
            <Stack.Screen name="GantiPassword" component={GantiPasswordScreen} />
        </Stack.Navigator>
    );
}

const IKON = {
    BerandaTab: ['home', 'indigo'],
    JadwalTab: ['calendar', 'oranye'],
    ProcurementTab: ['cart', 'oranye'],
    PersediaanTab: ['cube', 'teal'],
    MasterTab: ['grid', 'ungu'],
    ProfilTab: ['person', 'biru'],
};

function TabUtama({ tab, profil }) {
    const { colors, aksen } = useTema();
    // Aplikasi digambar edge-to-edge (navigationBarColor transparan), jadi tab
    // bar harus menaikkan sendiri kontennya setinggi inset bawah — kalau tidak,
    // labelnya tertimpa tombol Home/Back/Menu sistem Android.
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const lebarTab = width / (Object.values(tab).filter(Boolean).length + 1);
    const { tablet } = useTata();
    const sempit = !tablet && lebarTab < 73;

    // Tablet: tab bar bawah diganti rel di sisi kiri. Latarnya gelap supaya jam
    // dan baterai (ikon status bar putih) tetap terbaca di atas rel.
    const rel = tablet && {
        tabBarPosition: 'left',
        tabBarVariant: 'material',
        tabBarHideOnKeyboard: false,
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: colors.atasGradienRedup,
        tabBarActiveBackgroundColor: '#FFFFFF24',
        tabBarBackground: () => (
            <LinearGradient colors={aksen.indigo.header} style={StyleSheet.absoluteFill} />
        ),
        tabBarStyle: { width: LEBAR_REL + insets.left, paddingStart: 6 + insets.left, paddingEnd: 6, borderRightWidth: 0 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 4 },
    };

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarActiveTintColor: aksen[IKON[route.name][1]].teks,
                tabBarHideOnKeyboard: true,
                tabBarLabelPosition: 'below-icon',
                tabBarInactiveTintColor: colors.textMuted,
                tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                    borderTopWidth: 1,
                    // latar tetap membentang ke bawah, isinya yang dinaikkan
                    height: 74 + insets.bottom,
                    boxShadow: '0px -4px 14px #29286E0D',
                    paddingTop: 8,
                    paddingBottom: 8 + insets.bottom,
                },
                tabBarLabelStyle: { fontSize: sempit ? 10 : 11, fontWeight: '700', marginTop: 4 },
                tabBarIconStyle: { width: 36, height: 36 },
                tabBarIcon: ({ focused, color }) => {
                    const [ikon, warna] = IKON[route.name];
                    return focused ? <IkonTimbul nama={ikon} warna={warna} ukuran={32} />
                        : <Ionicons name={ikon + '-outline'} size={22} color={color} />;
                },
                ...rel,
            })}
        >
            {tab.beranda && <Tab.Screen name="BerandaTab" component={BerandaStack} options={{ title: 'Beranda' }} />}
            {tab.jadwal && (
                <Tab.Screen name="JadwalTab" component={JadwalStack} options={{ title: 'Jadwal' }} />
            )}
            {tab.procurement && (
                <Tab.Screen name="ProcurementTab" component={ProcurementStack} options={{ title: 'Procurement', tabBarLabel: !tablet && lebarTab < 60 ? 'Beli' : sempit ? 'Pengadaan' : 'Procurement' }} />
            )}
            {tab.persediaan && (
                <Tab.Screen name="PersediaanTab" component={PersediaanStack} options={{ title: 'Persediaan', tabBarLabel: sempit ? 'Stok' : 'Persediaan' }} />
            )}
            {tab.master && (
                <Tab.Screen name="MasterTab" component={MasterStack} options={{ title: 'Kelola' }} />
            )}
            <Tab.Screen name="ProfilTab" component={ProfilStack} options={{ title: profil ? 'Profil' : 'Akun' }} />
        </Tab.Navigator>
    );
}

export default function RootNavigator() {
    const { colors, styles, gelap } = useTema(gaya);
    const { user, memuat } = useAuth();
    const bawaan = gelap ? DarkTheme : DefaultTheme;
    const tema = {
        ...bawaan,
        colors: { ...bawaan.colors, primary: colors.primary, background: colors.background,
            card: colors.surface, text: colors.text, border: colors.border },
    };

    // pemulihan sesi dari SecureStore — hindari kedipan layar login
    if (memuat) {
        return (
            <View style={styles.splash}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }


    return (
        <NavigationContainer theme={tema}>
            {user ? (
                <OpsiProvider aktif={boleh(user, 'opsi')}>
                    <TabUtama tab={tabUntuk(user, GRUP)} profil={boleh(user, 'profil')} />
                </OpsiProvider>
            ) : (
                <LoginScreen />
            )}
        </NavigationContainer>
    );
}

const gaya = buatGaya(({ colors }) => ({
    splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
}));
