import { banks } from "./path";
import { road } from "./guidance";
export default function Actions({ p, skill, go, s, save, model, library }) {
  const exists = model.required.includes(skill);
  return (
    <div className="row actions">
      <a href={library.getResource(skill).url} target="_blank" rel="noreferrer">
        {library.getResource(skill).name} ↗
      </a>
      <button
        className="link"
        onClick={() => {
          if (!p.Role) return go(road, "Overview");
          if (!exists)
            save({
              extra: {
                ...s.extra,
                [model.role]: [...(s.extra?.[model.role] || []), skill],
              },
            });
          go(road, "Skill Gap|" + skill);
        }}
      >
        {!p.Role
          ? "Choose target"
          : exists
            ? "Review skill gap"
            : "Add to roadmap"}
      </button>
      <button
        className="link"
        onClick={() => go(road, "Certifications|" + skill)}
      >
        Certifications
      </button>
      {banks.includes(skill) && (
        <button
          className="link"
          onClick={() => go(road, "Skill Verification|" + skill)}
        >
          Verify {skill}
        </button>
      )}
    </div>
  );
}
