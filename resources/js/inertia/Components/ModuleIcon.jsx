import { moduleArt } from '../../recordViews.mjs';

export default function ModuleIcon({ name, children }) {
    const kind = moduleArt[name];
    return kind ? <span className={'module-art art-' + kind} aria-hidden="true" /> : children;
}
