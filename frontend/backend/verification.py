"""Server-only question bank. The first choice is correct before shuffling."""
import json
import secrets
import time
from flask import abort, g, jsonify
from accounts import api, body, limit

RAW = """
#Python
Slicing|What is [2, 4, 6][1:]?|[4, 6]|[2, 4]|4|Index 1 starts at the second item and the omitted end includes the rest.
Functions|What does a Python function return when it reaches the end without return?|None|0|False|Falling off the end returns the None singleton.
Loops|How many values are in range(1, 8, 2)?|4|3|5|The values are 1, 3, 5 and 7. The stop value is excluded.
Lists|After a = [1]; b = a; b.append(2), what is a?|[1, 2]|[1]|[2]|Both variables point to the same mutable list.
Mappings|Which expression returns 0 for an absent key k in a dict d?|d.get(k, 0)|d[k]|d.find(k, 0)|dict.get accepts a fallback without inserting the missing key.
Arithmetic|What is 7 // 2 in Python 3?|3|3.5|4|Floor division rounds down to the nearest integer for integer operands.
#Java
Integer division|What is the value of 7 / 2 with two int operands?|3|3.5|4|Integer division truncates toward zero.
Strings|Which compares the contents of two non-null String objects a and b?|a.equals(b)|a == b|a = b|String.equals compares characters. The equality operator checks identity.
Arrays|Which expression gives the length of int[] a?|a.length|a.size()|a.length()|Arrays expose a length field.
Loops|How many times does the body run in for(int i=0; i<3; i++)?|3|2|4|The body runs for i equal to 0, 1 and 2.
Inheritance|Which keyword lets one class inherit from another class?|extends|implements|imports|Classes extend a superclass and implement interfaces.
Types|Which is a primitive type?|boolean|String|Integer|boolean is a primitive. Integer and String are classes.
#SQL
Filtering|Which clause filters rows before grouping?|WHERE|HAVING|ORDER BY|WHERE filters input rows. HAVING filters groups.
Aggregation|Which expression counts all rows including rows where price is NULL?|COUNT(*)|COUNT(price)|SUM(price)|COUNT(*) counts rows regardless of column values.
Joins|Which join keeps all left rows and only matching right rows?|LEFT JOIN|INNER JOIN|CROSS JOIN|A left join fills unmatched right columns with NULL.
Missing values|Which condition tests for a missing price?|price IS NULL|price = NULL|price = 0|An equality comparison with NULL yields unknown.
Sorting|Which clause places the largest non-null numeric scores first when all scores are present?|ORDER BY score DESC|ORDER BY score ASC|GROUP BY score|Descending order places larger values before smaller ones.
Uniqueness|Which keyword removes duplicate result rows in a SELECT?|DISTINCT|UNION ALL|LIMIT|SELECT DISTINCT returns one row per unique combination of selected values.
#HTML
Links|Which attribute sets the destination of an anchor?|href|src|target|href supplies the URL. target chooses a browsing context.
Images|Which attribute provides a text alternative for an image?|alt|title|name|alt conveys the image equivalent to users who cannot see it.
Forms|Which input attribute matches a label element's for value?|id|name|value|An explicit label points to the control id.
Semantics|Which element marks the main content of a document?|main|aside|footer|main identifies the dominant page content.
Buttons|Which button type avoids submitting a surrounding form by default?|button|submit|reset|A button of type button has no default action. Reset clears changes.
Lists|Which element creates an ordered list?|ol|ul|dl|ol represents an ordered sequence.
#CSS
Layout|Which declaration makes a container use Flexbox?|display: flex|position: flex|layout: flex|The display property establishes the flex formatting context.
Spacing|Which property creates space inside the border?|padding|margin|outline|Padding surrounds content inside the border.
Selectors|Which selector targets elements with the class card?|.card|#card|card|A dot introduces a class selector.
Sizing|With border-box, a width of 100px and padding of 10px per side, what is the total width without margins or borders?|100px|120px|80px|Border-box includes padding in the declared width.
Responsive design|Which rule applies styles based on viewport conditions?|@media|@import|@font-face|Media queries conditionally apply a set of rules.
Typography|What is 2rem when the root font size is 16px?|32px|18px|8px|rem units multiply the root font size.
#JavaScript
Equality|What does 2 === '2' evaluate to?|false|true|undefined|Strict equality checks type without coercion.
Arrays|What does [2,3].map(x => x*2) return?|[4,6]|[2,3]|10|map creates a new array from each callback result.
Scope|Which declaration is block scoped and allows reassignment?|let|var|const|let is block scoped. const does not allow reassignment.
Functions|What does a function with no return statement yield on normal completion?|undefined|null|0|The implicit return value is undefined.
Strings|What is the type of 1 + '2'?|string|number|boolean|The string operand makes + concatenate the values.
Promises|What does an async function call always return?|A promise|A timer ID|A JSON string|An async function wraps normal return values in a promise.
#Git
Staging|Which command stages the current contents of notes.txt?|git add notes.txt|git status|git log|git add updates the index with selected changes.
Inspection|Which command lists working tree status?|git status|git branch|git fetch|Status summarizes staged, unstaged and untracked changes.
History|Which command lists commits on the current history by default?|git log|git init|git add|git log walks reachable commit history.
Branches|Which command creates and switches to a new topic branch?|git switch -c topic|git branch topic|git status topic|switch -c creates and selects a new branch.
Review|Which command shows staged differences from HEAD?|git diff --cached|git diff|git log -1|The cached option compares the index to the last commit.
Remotes|Which command fetches remote updates without merging into the current branch?|git fetch|git pull|git merge|Fetch updates remote tracking references without integrating them into the working branch.
#Data Analytics
Outliers|Which measure of center is less sensitive to one extremely large value?|Median|Mean|Range|The median depends on rank rather than the magnitude of an extreme value.
Percent change|A value rises from 80 to 100. What is its relative increase?|25%|20%|80%|Divide the change of 20 by the starting value of 80.
Visualization|Which graph best shows the relationship between two continuous numeric measurements per person?|Scatter plot|Pie chart|Single stacked bar|A scatter plot uses a coordinate for each measurement.
Data quality|Before removing rows that look duplicated, what should you establish?|What uniquely identifies an observation|The chart color|The row sort order|Two identical values may be distinct real events.
Sampling|Which issue can arise if only premium customers are surveyed about all customers?|Selection bias|An arithmetic overflow|A guaranteed representative result|Customers outside that group have no chance of selection.
Aggregation|Two equal-sized groups have means of 10 and 20. What is the combined mean?|15|30|10|The groups carry equal weight.
#Machine Learning
Generalization|Which split should remain untouched until final evaluation?|Test set|Training set|Validation set|Repeated tuning on test data biases the final estimate.
Classification|Which task is binary classification?|Predicting spam or not spam|Estimating a price|Grouping points without labels|A binary classifier predicts one of two labels.
Overfitting|Which pattern suggests overfitting?|Low training error and high validation error|Equal low errors|High error on both sets|The model fits training examples but generalizes poorly.
Leakage|Where should you fit a standard scaler before evaluating on held-out samples?|Training data only|All samples together|Test data only|Fitting on training data prevents leakage of held-out statistics.
Precision|Of 10 predicted positives, 8 are true positives. What is precision?|80%|20%|125%|Precision is true positives divided by all predicted positives.
Validation|Which method evaluates a model over several different held-out folds?|Cross-validation|One training accuracy calculation|Label encoding|Cross-validation rotates the held-out fold and aggregates results.
"""


def bank():
    result = {}
    for line in RAW.strip().splitlines():
        if line.startswith("#"):
            skill = line[1:]
            result[skill] = []
            continue
        topic, prompt, answer, b, c, explanation = line.split("|")
        if not all((topic, prompt, answer, b, c, explanation)) or len({answer,b,c}) != 3:
            raise ValueError("Invalid quiz item")
        result[skill].append((topic,prompt,[answer,b,c],explanation))
    for questions in result.values():
        if len({q[1] for q in questions}) < 5:
            raise ValueError("Insufficient questions")
    return result


BANK = bank()
rng = secrets.SystemRandom()


@api.post("/verification/start")
def start_quiz():
    skill = body().get("skill")
    if not isinstance(skill, str) or skill not in BANK:
        abort(400, "Select a supported skill.")
    order = [[index, rng.sample(range(3), 3)] for index in rng.sample(range(len(BANK[skill])), 5)]
    nonce = secrets.token_urlsafe(24)
    with g.db:
        g.db.execute("INSERT INTO quiz_attempts VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET nonce=excluded.nonce,expires=excluded.expires,payload=excluded.payload",
                     (g.user["id"], nonce, time.time()+1800, json.dumps([skill,order])))
    questions = []
    for index, choices in order:
        topic, prompt, options, _ = BANK[skill][index]
        questions.append(dict(prompt=prompt, options=[options[i] for i in choices]))
    return jsonify(attempt=nonce,questions=questions)


@api.post("/verification/submit")
def submit_quiz():
    data = body()
    answers, nonce = data.get("answers"), data.get("attempt")
    if (not isinstance(nonce,str) or not isinstance(answers,list) or len(answers)!=5
            or any(type(i) is not int or not 0<=i<3 for i in answers)):
        abort(400, "Answer all five questions.")
    with g.db:
        row = g.db.execute("DELETE FROM quiz_attempts WHERE uid=? AND nonce=? AND expires>? RETURNING payload",
                           (g.user["id"],nonce,time.time())).fetchone()
        if not row:
            abort(409, "This attempt expired or was replaced. Start again.")
        skill, order = json.loads(row["payload"])
        feedback = []
        for (index, choices), selected in zip(order,answers):
            topic, prompt, options, explanation = BANK[skill][index]
            feedback.append(dict(topic=topic,prompt=prompt,correct=choices[selected]==0,
                                 selected=options[choices[selected]],answer=options[0],explanation=explanation))
        score = sum(q["correct"] for q in feedback)
        result = dict(score=score, total=5, time=int(time.time()), weak=[q["topic"] for q in feedback if not q["correct"]],
                      demonstrated=[q["topic"] for q in feedback if q["correct"]])
        g.db.execute("INSERT INTO skill_checks VALUES(?,?,?) ON CONFLICT(uid,skill) DO UPDATE SET result=excluded.result",
                     (g.user["id"], skill, json.dumps(result)))
    return jsonify(skill=skill,result=result,feedback=feedback)
