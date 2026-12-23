import { useId } from 'react';
import ModuleIcon from '../../Components/ModuleIcon';

// Ilustrasi saja. Nama dan status tetap mengikuti data inventaris.
export default function AssetArt({ name }) {
    const id = useId().replace(/:/g, '');
    const display = /\b(pc|komputer|computer|monitor|desktop|laptop|tv)\b/i.test(name);
    const camera = /\b(cctv|kamera)\b/i.test(name);
    const ac = /\b(ac|air conditioner)\b/i.test(name);
    const module = /\b(pompa|dispenser|nozzle)\b/i.test(name) ? 'Dispenser'
        : /\b(truk|mobil|kendaraan)\b/i.test(name) ? 'Pengiriman'
        : /\b(tangki|dombak)\b/i.test(name) ? 'Dombak' : null;
    if (!display && module) return <ModuleIcon name={module} />;

    const colors = display ? ['#60d9ff', '#3250f3', '#3123a9'] : ['#ffe5a5', '#ffa23e', '#e36018'];
    return (
        <svg viewBox="0 0 160 128" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1">
                    <stop stopColor={colors[0]} />
                    <stop offset=".65" stopColor={colors[1]} />
                    <stop offset="1" stopColor={colors[2]} />
                </linearGradient>
                <linearGradient id={id + 'shell'} x1="0" y1="0" x2=".4" y2="1">
                    <stop stopColor="#fff" /><stop offset="1" stopColor="#b3c6fa" />
                </linearGradient>
            </defs>
            <ellipse cx="79" cy="110" rx="56" ry="8" fill="#283990" opacity=".13" />
            {ac ? <>
                <path d="M9 42q0-7 8-9l107-14 22 9-3 44L31 90 9 77z" fill="#a6b7e3" />
                <path d="M10 40q1-6 8-7l106-14 21 8L30 45Z" fill="#fff" />
                <g transform="matrix(1 -.15 0 1 25 44)">
                    <rect width="125" height="47" rx="7" fill={'url(#' + id + 'shell)'} />
                    <rect x="8" y="30" width="109" height="13" rx="4" fill="#344770" />
                    <path d="M9 36h107" stroke="#748fc4" strokeWidth="3" />
                    <rect x="96" y="10" width="19" height="8" rx="4" fill="#17bea1" />
                    <path d="M17 48v8q0 9-10 9m34-17v16q0 9-10 9m36-25v22m25-22v14q0 9 10 9" stroke="#37bef8" strokeLinecap="round" strokeWidth="4" />
                </g>
            </> : camera ? <>
                <path d="M120 50v39l-27 12-35-10" stroke="#7e94cd" strokeWidth="13" strokeLinejoin="round" />
                <path d="M120 50v35L93 97 57 86" stroke="#c4d4ff" strokeWidth="7" strokeLinejoin="round" />
                <path d="M86 42q37-13 47-7v49q0 19-27 12L54 82Z" fill="#95aada" />
                <path d="M14 48L105 18q31-6 38 14l1 29-80 27Z" fill={'url(#' + id + 'shell)'} />
                <path d="M14 48L105 18q17-4 27 2L49 45Z" fill="#fff" />
                <rect x="15" y="42" width="59" height="58" rx="19" fill="#d2dcff" />
                <rect x="18" y="45" width="50" height="52" rx="16" fill="#1b2855" />
                <circle cx="43" cy="71" r="17" fill="#546ab4" />
                <circle cx="43" cy="71" r="13" fill="#132252" />
                <circle cx="43" cy="71" r="8" fill="#5561e9" />
                <circle cx="48" cy="66" r="4" fill="#8bedff" />
                <circle cx="60" cy="53" r="2" fill="#28e2ab" />
            </> : display ? <>
                <path d="M43 95l20-5 33 7v5l-21 5-32-7z" fill="#7889cc" />
                <path d="M43 95l20-6 33 8-21 5z" fill="#e2efff" />
                <path d="M64 79v15l14 3 6-2V80z" fill="#8c9ae2" />
                <path d="M24 19q0-6 5-7l6-2 89 13q10 2 10 10v52q0 6-5 8l-7 2z" fill="#7b8ada" />
                <path d="M27 13l7-3 91 13 5 3-8 3z" fill="#fff" />
                <g transform="matrix(1 .15 0 1 21 11)">
                    <rect width="106" height="69" rx="7" fill={'url(#' + id + 'shell)'} />
                    <rect x="4" y="4" width="98" height="55" rx="4" fill="#222b68" />
                    <rect x="7" y="7" width="92" height="49" rx="2" fill={'url(#' + id + ')'} />
                    <circle cx="75" cy="20" r="8" fill="#ffdc82" />
                    <path d="M7 46Q33 16 59 37T99 27v29H7Z" fill="#65eff1" />
                    <path d="M7 52Q22 29 50 45T99 37v19H7Z" fill="#4680ff" />
                    <circle cx="53" cy="64" r="2" fill="#686bd6" />
                </g>
                <path d="M17 100l12-5 56 11v4l-13 6-55-12z" fill="#8196de" />
                <path d="M17 100l13-6 55 12-13 6z" fill="#e3f0ff" />
                <path d="M28 99l44 9m-39-11 44 9" stroke="#a2b8ea" strokeWidth="1.8" strokeDasharray="3 1"/>
                <ellipse cx="111" cy="109" rx="9" ry="5" fill="#8da2e6" />
                <ellipse cx="111" cy="107" rx="9" ry="5" fill="#e3edff" />
            </> : <>
                <path d="M26 34L78 10q3-1 6 0l50 24v57L82 118q-2 1-4 0L26 91Z" fill={'url(#' + id + ')'} />
                <path d="M26 34L78 10q3-1 6 0l50 24-54 26Z" fill="#ffdf99" />
                <path d="M80 60l54-26v57l-54 28Z" fill="#bb4619" opacity=".35" />
                <path d="M51 22l12-5 52 26-12 6z" fill="#ffba60" />
                <path d="M103 49l12-6v22l-6-1-6 7z" fill="#f18830" />
                <path d="M36 59l27 13v21L36 80z" fill="#fff4db" />
                <path d="M42 68l14 7m-14-1 9 4" stroke="#bd7443" strokeWidth="3" strokeLinecap="round" />
                <path d="M26 34l54 26 54-26m-54 26v58" stroke="white" strokeOpacity=".45" strokeWidth="2" />
            </>}
        </svg>
    );
}
