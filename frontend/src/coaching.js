const cases = [
  [
    /recursion|recursive/i,
    "Trace a recursive call",
    "Separate the stopping condition from the smaller problem.",
    "Trace factorial(3) as 3 × 2 × 1. Stop at 1, then return through each call.",
    "Try 1 and 4 and write the return values.",
  ],
  [
    /loop|iteration/i,
    "Follow a loop",
    "Record each iteration before running the program.",
    "For total = 0 and values 2, 3, the running total becomes 2 then 5.",
    "Trace an empty list to check the starting value.",
  ],
  [
    /sql|joins?\b/i,
    "Check a query",
    "Write down the expected rows before choosing a join.",
    "A left join keeps customers without orders. Multiple orders can repeat a customer.",
    "Test one customer with zero orders and one with two.",
  ],
  [
    /error|exception|bug|debug|crash/i,
    "Isolate a programming error",
    "Keep the smallest input that reproduces the error. Find the first failing line in your code.",
    "Compare the expected input type with the value actually passed.",
    "Share the language, exact error and a minimal example without secrets.",
  ],
  [
    /time management|balance|academics?|schedule|exams?/i,
    "Balance coursework and preparation",
    "List fixed deadlines first. Reserve one short block after the nearest deadline for a career task.",
    "After revision, spend 20 minutes answering one interview question.",
    "Schedule the first session now.",
  ],
  [
    /intern|no experience/i,
    "Build evidence without work history",
    "Find one requirement in a real listing. Match it to coursework and document what you did yourself.",
    "Describe a class dataset analysis as coursework with its source and method.",
    "Write one evidence-backed bullet before applying.",
  ],
  [
    /interview|nervous/i,
    "Practice a focused answer",
    "Write one example with a situation, your action and the result.",
    "For a team disagreement, explain how the team tested two options.",
    "Time a 60-second answer and remove details unrelated to the question.",
  ],
  [
    /resume|resume|placement|ats\b/i,
    "Strengthen a placement application",
    "Match one requirement to a real achievement. Lead with your contribution.",
    "Replace a tool list with the problem, tool and result you actually observed.",
    "Check each claim against your work.",
  ],
  [
    /project/i,
    "Reduce project scope",
    "Choose one user and one task. Define a successful output before adding features.",
    "For a library tool, start by checking out one available book.",
    "Write one acceptance test and one failure case.",
  ],
  [
    /career|choose|confused|which role/i,
    "Test a career choice",
    "Name two roles and compare a day-to-day task from each.",
    "Try cleaning a spreadsheet and sketching a screen for its results.",
    "Which task would you choose to repeat, and why?",
  ],
  [
    /free|resources?|learn|coding|programming|technical knowledge|technology/i,
    "Learn one skill",
    "Choose a single concept and reproduce a worked example before changing one input.",
    "For Python, sum two values, then try an empty list.",
    "Which language or topic and which step are unclear?",
  ],
];
export function solve(text, level) {
  const item = cases.find(([pattern]) => pattern.test(text));
  if (!item)
    return "This question is outside the offline guide. A connected AI provider is required for a tailored explanation. Which topic and specific step are you stuck on?";
  const [, title, method, example, next] = item;
  return [
    title,
    "Your question · " + text,
    "1. " + method,
    "2. " + example,
    "3. " +
      (level === "Beginner"
        ? "Explain each step in your own words."
        : level === "Advanced"
          ? "Compare alternatives and document the limits of your approach."
          : "Test your approach on a second example."),
    "Next · " + next,
  ].join("\n\n");
}
const examples = {
  SQL: [
    "How would you count customers without counting repeat purchases twice?",
    "COUNT(DISTINCT customer_id) counts unique non-null customers. Test repeated IDs and decide how to handle missing IDs.",
    /distinct|unique|deduplic/i,
  ],
  Python: [
    "When would you use a set instead of a list?",
    "A set removes duplicates and supports membership checks. A list preserves order and repeated entries. Test both on [2,2,1].",
    /unique|duplicate|membership/i,
  ],
  Git: [
    "How do you safely undo a published change on a shared branch?",
    "Use git revert to create a compensating commit. Review the diff and rerun tests before sharing it.",
    /\brevert\b/i,
  ],
  HTML: [
    "How do you give a form field an accessible name?",
    "Associate a visible label with the input using matching for and id values. Test by clicking the label.",
    /label/i,
  ],
  CSS: [
    "How do you prevent a row of cards from overflowing?",
    "Use a wrapping flex layout and flexible widths. Check the smallest viewport with a long title.",
    /wrap|grid|responsive/i,
  ],
  JavaScript: [
    "How would you handle a failed fetch?",
    "Check response.ok for HTTP errors and catch network failures. Test a 404 separately from going offline.",
    /response\.ok|status|http/i,
  ],
  Excel: [
    "How would you summarize sales by region?",
    "Group rows by region in a pivot table and sum sales. Compare its grand total to the source.",
    /pivot|sumif/i,
  ],
  Figma: [
    "How would you test a new sign-up flow?",
    "Link frames into a prototype and observe users trying to register without hints. Record where they stop.",
    /prototype|usability|users/i,
  ],
  Linux: [
    "How would you investigate a full disk?",
    "Check filesystem usage with df, then compare directory sizes with du. Verify which volume is affected before making changes.",
    /\bdf\b|filesystem|directory size/i,
  ],
  Java: [
    "Why might two equal strings fail a comparison with ==?",
    "For objects, == compares references. Use equals to compare string content and account for nulls.",
    /equals|reference/i,
  ],
};
export function coaching(type, skill, index, answer, level) {
  const variants = {
    HR: [
      null,
      [
        "Name a gap and a concrete plan.",
        "I am improving how I present results. I record one short explanation and ask a peer what was unclear.",
      ],
      [
        "Describe feedback you have applied.",
        "I learn most from a specific example. A reviewer flagged an unclear chart, so I added units and asked them to read it again.",
      ],
    ],
    Behavioral: [
      null,
      [
        "Take responsibility and explain prevention.",
        "I missed a duplicate row in a class report. I corrected the total and added a check for repeated IDs.",
      ],
      [
        "Explain priorities and communication.",
        "I prioritized the required demo, told my team which optional work could wait and reserved time to test before submission.",
      ],
    ],
    Fresher: [
      null,
      [
        "Show independent learning.",
        "I learned to use version control outside class. I practiced by restoring a file and reviewing the change history.",
      ],
      [
        "Explain how you reduce uncertainty.",
        "I clarify the expected output, read one worked example, then test the smallest useful version and ask for feedback.",
      ],
    ],
    Resume: [
      null,
      [
        "Support your claim with evidence.",
        "I checked my output against a manually calculated example and repeated the test with an empty input.",
      ],
      [
        "Describe a limitation and improvement.",
        "My first version relied on manual checks. I would automate the repeated cases and compare the results.",
      ],
    ],
  };
  const examplesByType = {
    HR: [
      "Connect your motivation to one duty.",
      "I enjoy turning unclear requirements into testable steps. I would ask the team how it defines success.",
      "motivat|enjoy|want|learn|interest",
    ],
    Behavioral: [
      "Give context, your action and an observable outcome.",
      "When two approaches conflicted, I proposed a small trial. We compared outcomes and agreed on a decision rule.",
      "team|we |deadline|mistake|disagree",
    ],
    Resume: [
      "Separate your contribution from team output.",
      "I owned the validation step. I compared expected and actual results and documented the cases that failed.",
      "my |i |course|project",
    ],
    Fresher: [
      "Use coursework and explain what changed in your thinking.",
      "In a class exercise I tested an assumption on a smaller example. I used the mismatch to correct my approach.",
      "class|course|stud|learn|project",
    ],
    Technical: [
      "Describe a realistic use of " + skill + " and how to verify it.",
      "I would define a small " +
        skill +
        " task, specify expected output, then test normal and missing inputs. I would compare the result with an independent example.",
      "test|check|expected",
    ],
  };
  const [concept, sample, pattern] =
    (type === "Technical" && examples[skill]) || examplesByType[type];
  const variant = variants[type]?.[index];
  const tests = [
    [
      "Topic",
      new RegExp(pattern, "i").test(answer),
      "Address this point directly · " + concept,
    ],
    [
      "Reasoning",
      /\b(because|so that|therefore|since|instead|to avoid|which means)\b/i.test(
        answer,
      ),
      "Explain why the method fits.",
    ],
    [
      "Clarity",
      answer.trim().split(/\s+/).length >= 8 &&
        answer.split(/[.!?]/).every((x) => x.trim().split(/\s+/).length <= 40),
      "Use complete, short sentences.",
    ],
    [
      "Evidence",
      /test|result|example|verified|measured|checked|compared|learned/i.test(
        answer,
      ),
      "Give an example or observable outcome.",
    ],
    ...(level === "Beginner"
      ? []
      : [
          [
            "Alternatives",
            /alternative|trade.?off|instead|versus|compared/i.test(answer),
            "Explain a trade-off.",
          ],
        ]),
    ...(level === "Advanced"
      ? [
          [
            "Risks",
            /risk|fail|edge|limit/i.test(answer),
            "Identify a failure mode.",
          ],
        ]
      : []),
  ];
  const missing = tests.filter((x) => !x[1]);
  return {
    concept: variant?.[0] || concept,
    sample: variant?.[1] || sample,
    missing: missing.map((x) => x[0]),
    review: [
      "Signals found · " +
        (tests
          .filter((x) => x[1])
          .map((x) => x[0])
          .join(", ") || "No clear signals yet"),
      ...missing.map((x) => x[2]),
      "Check correctness against this example · " + (variant?.[1] || sample),
      "Local wording checks cannot validate factual correctness. Use only true personal examples.",
    ].join("\n\n"),
  };
}
