// Material Symbols icon. The glyph name must also be listed in index.html's icon_names.
export default function Icon({ name, size = 18, filled = false, className = "" }) {
  return (
    <span
      className={`material-symbols-outlined ${filled ? "icon-filled" : ""} ${className}`}
      style={{ fontSize: size }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
