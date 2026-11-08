export default function BrandMark({ className = 'h-10 w-14' }: { className?: string }) {
  return (
    <img
      src="/logo.png?v=2"
      alt="MentorLink"
      className={`object-contain ${className}`}
    />
  );
}
