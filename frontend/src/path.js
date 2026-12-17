export const banks = [
  "Python",
  "Java",
  "SQL",
  "HTML",
  "CSS",
  "JavaScript",
  "Git",
  "Data Analytics",
  "Machine Learning",
];
export const tools = [
  "Professional Email Writer",
  "Cover Letter Builder",
  "Interview Preparation",
  "Student Problem Solver",
];
export const sections = [
  "Overview",
  "Skill Gap",
  "Skill Verification",
  "Certifications",
  "Explore Other Roles",
];
export const duties = {
  "Software Engineer":
    "Design, test and maintain reliable software for real users.",
  "Python Developer":
    "Automate workflows, build APIs and test data processing code.",
  "Data Analyst":
    "Clean data, investigate patterns and communicate decisions with reports.",
  "Full Stack Developer":
    "Build interfaces, connect APIs and maintain application data.",
  "AI Engineer":
    "Develop AI features, evaluate output quality and deploy models responsibly.",
  "Machine Learning Engineer":
    "Build training pipelines, validate predictions and monitor model quality.",
  "Data Scientist":
    "Frame experiments and explain statistical findings to decision makers.",
  "Cloud Engineer":
    "Provision infrastructure and monitor reliability, capacity and cost.",
  "Cybersecurity Analyst":
    "Review security alerts, document incidents and improve protective controls.",
  "Business Analyst":
    "Clarify stakeholder needs and turn them into measurable requirements.",
  "DevOps Engineer":
    "Automate releases, monitor production and improve recovery procedures.",
  "UI/UX Designer": "Research user needs, prototype flows and test usability.",
  "Java Developer":
    "Implement and test maintainable Java services and business rules.",
  "Frontend Developer": "Build accessible, responsive browser interfaces.",
  "Backend Developer": "Design APIs, model data and keep services reliable.",
};
const guides = {
  Java: "https://dev.java/learn/",
  CSS: "https://developer.mozilla.org/en-US/docs/Web/CSS",
  HTML: "https://developer.mozilla.org/en-US/docs/Web/HTML",
  SQL: "https://www.postgresql.org/docs/current/tutorial.html",
  "Data Analytics":
    "https://learn.microsoft.com/en-us/training/powerplatform/power-bi/",
  "Machine Learning":
    "https://developers.google.com/machine-learning/crash-course",
  "Spring Boot": "https://spring.io/guides/gs/spring-boot",
  PyTorch: "https://pytorch.org/tutorials/",
  NumPy: "https://numpy.org/doc/stable/user/absolute_beginners.html",
  Linux: "https://ubuntu.com/tutorials/command-line-for-beginners",
  AWS: "https://skillbuilder.aws/",
  Statistics: "https://www.khanacademy.org/math/statistics-probability",
  Mathematics: "https://www.khanacademy.org/math/linear-algebra",
  "Deep Learning": "https://www.tensorflow.org/tutorials",
  Figma: "https://help.figma.com/",
  Accessibility: "https://www.w3.org/WAI/tutorials/",
};
export const practiceLink = (skill, library) =>
  guides[skill] || library.getResource(skill).url;
export function setTarget(role, { p, save, go }) {
  if (
    p.Role &&
    p.Role !== role &&
    !window.confirm("Switch to " + role + " as your target role?")
  )
    return;
  if (p.Role !== role) save({ profile: { ...p, Role: role } });
  go("Career Roadmap", "Overview");
}
