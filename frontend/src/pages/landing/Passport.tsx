import leather from "./art/leather.webp";

export default function Passport({ name }: { name: string }) {
  const size = Math.min(6.5, 28 / Math.sqrt(name.length));
  return (
    <div className="bound" aria-hidden="true">
      <img src={leather} width="850" height="1329" alt="" />
      <b className="cover-name" dir="auto" style={{ fontSize: `${size}cqw` }}>
        {name}
      </b>
    </div>
  );
}
