# Assignment Guide

How orders, production lines and people are connected across the four stages —
**Production, Checking, Ironing, Packing** — and the exact order to do it in.

This covers the assignment system only. For the production schedule and how
output is recorded, see the main [README](../README.md).

---

## 1. The one idea to hold on to

Everything rests on a single record. The app calls it an **assignment**, and it
is always the same three things joined together:

> **one order** + **one production line** + **one stage**

That triple is unique. A line can only be assigned once to a given stage of a
given order — but the *same* line can run several stages, and several orders,
at once.

An assignment is what makes production trackable. Until it exists:

- the Line In-charge sees nothing to record against,
- the MD's stage tab for that order is empty.

Each assignment also carries **how output is entered** for that line and stage:
hourly, or shift-based. This is set per assignment, so one order can be hourly
on Production and shift-based on Packing.

## 2. How the pieces connect

```mermaid
graph LR
    U["Line In-charge<br/><i>user account</i>"] -->|assigned to| L["Production Line<br/><i>L1, CHK, IRN…</i>"]
    O["Order<br/><i>UKT-2451</i>"] --> A
    L --> A["<b>ASSIGNMENT</b><br/>order + line + stage<br/><i>+ hourly or shift</i><br/><i>+ admin targets</i>"]
    S["Stage<br/><i>Production / Checking<br/>Ironing / Packing</i>"] --> A
    A --> P["Order target<br/><i>per day and per hour</i><br/><b>set by Admin</b>"]
    A --> E["Actual output<br/><i>recorded by In-charge</i>"]
    P --> M["MD dashboard"]
    E --> M
```

Two things about this shape are worth knowing, because they surprise people:

**People attach to lines, not to assignments.** You put an in-charge on Line 1
once. From then on they automatically get every order and every stage that Line
1 runs. You never re-assign the person per order.

**A line's section is filing, not a restriction.** On **Admin → Production
Lines** every line sits under one of the four stages, which is how you manage
them separately. That is organisation only — any line can still be assigned to
any stage. If your checking happens on the stitching floor, assign `L1` to the
Checking stage and it works exactly the same.

## 3. The process

Steps 1–3 are done once when you set the factory up. Steps 4–6 repeat for every
new order.

```mermaid
flowchart TD
    Start([Start]) --> S1

    subgraph once ["Once, at setup"]
        S1["<b>1. Create production lines</b><br/>Admin → Production Lines<br/><i>code, name, operators</i>"]
        S2["<b>2. Create Line In-charge users</b><br/>Admin → Users<br/><i>username + password</i>"]
        S3["<b>3. Put an in-charge on each line</b><br/>Admin → Production Lines<br/><i>→ Assign an in-charge</i>"]
        S1 --> S2 --> S3
    end

    S3 --> S4

    subgraph perorder ["For every order"]
        S4["<b>4. Create the order</b><br/>Admin → Orders → New order<br/><i>number, name, colour, style,<br/>image, quantity</i>"]
        S5["<b>5. Open the order,<br/>pick a stage tab</b><br/><i>Production / Checking /<br/>Ironing / Packing</i>"]
        S6["<b>6. Assign a production line</b><br/><i>line + input method<br/>+ day and hour target</i>"]
        S4 --> S5 --> S6
    end

    S6 --> Q1{"Another line<br/>on this stage?"}
    Q1 -->|Yes| S6
    Q1 -->|No| Q2{"Another stage<br/>for this order?"}
    Q2 -->|Yes| S5
    Q2 -->|No| Done

    Done["<b>Assignment complete</b>"] --> R1["In-charge records output<br/>at each scheduled time"]
    Done --> R2["MD watches the stage tabs<br/>at /md"]

    style Done fill:#B7E5CD,stroke:#2F6A4F,color:#14252D
    style S6 fill:#8ABEB9,stroke:#305669,color:#14252D
```

### Step 4 — create the order

**Admin → Orders → New order.** Order number, name, colour, style, image and
quantity. Quantity is the full order; it is what the MD's *pending* figure
counts down from.

An order with no assignments does nothing yet. The Admin overview flags these
under *Orders with no lines assigned*.

### Step 5 — pick the stage

Open the order. The four stage tabs sit under the order summary. **The tab you
are on decides which stage you are assigning to** — this is the step people
miss. Assigning a line while the Production tab is selected assigns it to
Production only.

The number on each tab is how many lines that stage already has.

### Step 6 — assign the line

Four fields:

| Field | Required | What it does |
|---|---|---|
| **Production line** | Yes | Which line runs this stage. Lines already on this stage of this order are hidden, so you can't double-assign. |
| **Line in-charge** | No | A shortcut. Picking someone here adds them to the *line* — the same as doing it from the Production Lines page. Leave it alone if the line already has its in-charge. |
| **Input method** | Yes | **Hourly** — output is entered at the 10 scheduled times (9:30, 10:30, 11:45, 12:45, 2:30, 3:30, 4:45, 5:45, 7:00, 7:45). The 7:45 entry is made the next morning. **Shift-based** — one entry per shift, using a shift timing set. |
| **Order target** | Yes, in practice | A **one day target** and a **one hour target**. Fill in either — the other is worked out across the 10 production hours. Without it the in-charge can still record output, but there is nothing to measure it against. |
| **Total pieces for this stage** | No | The whole run on this line, not a daily figure. Reference only. |

Choosing **Shift-based** asks for a shift timing set. Sets are shared and fully
editable under **Admin → Shift Timings**.

**The order target is the single source of truth.** Whatever you enter here is
what the line in-charge sees on their entry screen and what every figure on the
MD dashboard is measured against. In-charges do no planning of their own — they
only record what came off the line.

Repeat for every line on that stage, then move to the next tab and repeat for
the stage after it.

## 4. A worked example

Order **UKT-2451**, 12,000 pieces, stitched on two lines and finished on one
section each.

| Stage | Line | Input method | Why |
|---|---|---|---|
| Production | L1 | Hourly | Stitching output is watched hour by hour |
| Production | L2 | Hourly | Second line on the same order |
| Checking | CHK | Hourly | Feeds off stitching, same rhythm |
| Ironing | IRN | Shift-based | Batched work; per-shift counts are enough |
| Packing | PCK | Shift-based | Batched work |

That is **five assignments**. In the UI: create the order, then on the
Production tab assign L1 and L2, on the Checking tab assign CHK, on the Ironing
tab assign IRN, on the Packing tab assign PCK.

If Ravi is in-charge of L1 and Sunil of L2, both were set up once on the
Production Lines page. Neither needed touching here.

## 5. Rules the system enforces

| Rule | What you'll see |
|---|---|
| A line can't be assigned twice to the same order **and** stage | The line disappears from the dropdown |
| A line **can** be assigned to several stages, and to several orders | Normal and expected |
| Shift-based input needs a shift timing set | Save is refused until you pick one |
| A line with any assignment can't be deleted | Delete is refused; remove the assignments first |
| Removing an assignment removes its recorded output | The confirmation says so — it cannot be undone |
| A recorded entry cannot be changed by the in-charge | Enforced in the database, not just the UI |
| A line with no in-charge can't record anything | Amber warning on the order page and the Admin overview |
| The same order number may repeat with a different colour | Allowed by design |
| The same order number **and** colour cannot repeat | "This order already exists for this colour." |

## 6. Changing things later

**Switch hourly ↔ shift:** open the order, go to the stage tab, expand *Edit
input method and targets*. Output already recorded stays as entered.

**Pause a line without losing its history:** in the same panel, untick
**Active**. It stops counting toward the MD's totals and drops off the
in-charge's list; tick it back on to resume.

**Change a target:** open the order, go to the stage tab, expand *Edit input
method and targets*. The new figure applies immediately to the in-charge's
screen and to the MD dashboard.

**Move a stage to a different line:** assign the new line, then remove the old
one — but only once you've noted its output, because removing it deletes that
line's entries for the order.

**Change who runs a line:** Admin → Production Lines. Add or remove in-charges
there; every assignment on that line follows automatically. A line can have
more than one in-charge, which is how you cover two shifts of supervisors.

## 7. Checklist before you leave the Admin page

- [ ] Every stage this order actually goes through has at least one line
- [ ] Every assigned line shows an in-charge — no amber warning
- [ ] Input method matches how the floor really reports (hourly vs shift)
- [ ] Every assigned line has a day and hour target
- [ ] For shift-based, the shift set matches the real shift timings
- [ ] The order appears under **MD → Orders** with all four stage bars visible

Once those hold, the in-charges can plan their day at `/line` and the MD sees
the order live at `/md`.
