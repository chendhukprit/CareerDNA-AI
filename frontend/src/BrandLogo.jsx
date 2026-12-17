export default function BrandLogo({ compact = false }) {
  return (
    <div className={"brand" + (compact ? " mobileBrand" : "")}>
      <img
        src="/brand/careerdna.svg"
        className="brandSymbol"
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        alt={compact ? "CareerDNA AI" : ""}
      />
      {!compact && (
        <>
          CareerDNA<strong>AI</strong>
        </>
      )}
    </div>
  );
}
