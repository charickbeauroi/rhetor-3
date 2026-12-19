/** Photo de profil ronde, ou initiale sur fond pastel. */
export function Avatar({
  photo,
  name,
  size = 40,
  className = '',
}: {
  photo?: string;
  name?: string;
  size?: number;
  className?: string;
}) {
  const initial = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return photo ? (
    <img
      src={photo}
      alt=""
      referrerPolicy="no-referrer"
      className={`shrink-0 rounded-full object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
