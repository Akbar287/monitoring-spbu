export default function BrandMark({ size = 42 }) {
    return (
        <svg width={size} height={size} aria-hidden="true" focusable="false">
            <use href="#spbu-mark" />
        </svg>
    );
}
