// Ikon dan tombol memakai dasar pekat agar teks putih tetap terbaca di kedua tema.
function buatAksen(kilau, solid, dasar, teks, lembut) {
    return { kilau, solid, dasar, teks, lembut, gradien: [solid, dasar], header: [dasar, solid], garis: solid };
}

const terang = {
    indigo: buatAksen('#9185FF', '#5545E9', '#3024AB', '#4134BA', '#EDEBFF'),
    ungu:   buatAksen('#D481FF', '#9439DB', '#5C1DA6', '#7524B1', '#F5E9FF'),
    biru:   buatAksen('#55CFFF', '#146AEA', '#1243BC', '#1455BF', '#E5F3FF'),
    teal:   buatAksen('#44E4D0', '#00807D', '#005665', '#006B6B', '#DBF9F4'),
    hijau:  buatAksen('#62EDA4', '#008451', '#045342', '#00643F', '#DFFAEF'),
    oranye: buatAksen('#FFBE54', '#CE4309', '#9F2719', '#A13908', '#FFF0DC'),
    merah:  buatAksen('#FF8872', '#DA2849', '#AA1045', '#AF173A', '#FFE8ED'),
    pink:   buatAksen('#FF8DDD', '#CB2380', '#8D125C', '#A11367', '#FFE6F5'),
    abu:    buatAksen('#A6B4D3', '#5E7099', '#384567', '#465574', '#EBEFF8'),
};

function aksenGelap(asal, teks, lembut) {
    return { ...asal, teks, lembut, garis: teks, header: [lembut, asal.dasar] };
}

const gelap = {
    indigo: aksenGelap(terang.indigo, '#C4B9FF', '#2A2652'),
    ungu:   aksenGelap(terang.ungu, '#E0B5FF', '#38224E'),
    biru:   aksenGelap(terang.biru, '#92CCFF', '#162F54'),
    teal:   aksenGelap(terang.teal, '#64EFDE', '#10383E'),
    hijau:  aksenGelap(terang.hijau, '#75E9B3', '#123C33'),
    oranye: aksenGelap(terang.oranye, '#FFC388', '#452B22'),
    merah:  aksenGelap(terang.merah, '#FF9AAE', '#462237'),
    pink:   aksenGelap(terang.pink, '#FFB2DC', '#452040'),
    abu:    aksenGelap(terang.abu, '#C6D1EF', '#29334D'),
};

function buatPalet(dark) {
    const aksen = dark ? gelap : terang;
    const colors = {
        primary: dark ? aksen.indigo.teks : aksen.indigo.solid,
        primaryDark: dark ? '#D7CEFF' : aksen.indigo.dasar,
        primarySoft: aksen.indigo.lembut,
        terpilih: aksen.indigo.solid,
        success: aksen.hijau.garis, successSoft: aksen.hijau.lembut,
        warning: aksen.oranye.garis, warningSoft: aksen.oranye.lembut,
        danger: aksen.merah.garis, dangerSoft: aksen.merah.lembut,
        info: aksen.biru.garis, infoSoft: aksen.biru.lembut,
        text: dark ? '#F2F5FF' : '#171E44',
        textMuted: dark ? '#B2BFD9' : '#596584',
        border: dark ? '#344363' : '#DAE1F2',
        background: dark ? '#0C1224' : '#F1F4FF',
        surface: dark ? '#18223B' : '#FFFFFF',
        input: dark ? '#101A30' : '#F7F9FF',
        atasGradien: '#FFFFFF',
        atasGradienRedup: 'rgba(255,255,255,0.9)',
        login: dark ? ['#080F22', '#161842', '#322157'] : ['#2328A7', '#5544E9', '#8144E9'],
        bayanganLogin: dark ? '0px 4px 0px #10152D, 0px 14px 26px #06081977'
            : '0px 5px 0px #CBC9FF, 0px 14px 26px #20117766',
    };
    const typography = {
        title: { fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
        heading: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
        body: { fontSize: 14, color: colors.text, lineHeight: 20 },
        muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
        caption: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
    };
    const bayangan = {
        kartu: { boxShadow: dark ? '0px 2px 0px #060A17, 0px 5px 10px #03071340'
            : '0px 2px 0px #DCE2F5, 0px 5px 10px rgba(40,56,121,0.07)' },
        naik: { boxShadow: dark ? '0px 3px 0px #070917, 0px 8px 16px #01031570'
            : '0px 3px 0px rgba(38,36,113,0.18), 0px 8px 16px rgba(43,42,122,0.16)' },
    };
    return { gelap: dark, colors, aksen, typography, bayangan };
}

export const palet = { light: buatPalet(false), dark: buatPalet(true) };

export function temaAktif(mode, sistem) {
    return mode === 'light' || mode === 'dark' ? mode : sistem === 'dark' ? 'dark' : 'light';
}
