# RetailPulse Studio

RetailPulse Studio is an interactive retail analytics portfolio project by **Ogunkunle Goodness Feranmi**. It uses a practice retail workbook to explore where stores miss sales targets, which products customers buy, and where inventory needs attention.

[Open the browser dashboard](https://godspeedxreal.github.io/MY-PORTFOLIO/projects/retailpulse/) · [Download the Excel workbook](./RetailPulse_Messy_BI_Portfolio_Dataset.xlsx)

| Report page | Question to investigate |
| --- | --- |
| Executive overview | Which stores missed target, and how did revenue and margin change over time? |
| Customers & products | Which categories drive purchases and approved returns? |
| Operations & inventory | Where are stock levels, shipping delays or supplier lead times a concern? |

Start with a region on the executive page, then switch pages to investigate its products and stock. The build workspace documents data preparation, model relationships and DAX measures. Checklist progress and notes are saved in the current browser.

## Run locally

Open the project folder in VS Code and serve `index.html` with Live Server. The dashboard loads `workbook.json` over HTTP. Keep it beside `app.js` and `style.css`.

## Explore in Power BI

The published demo runs in the browser. For a native Power BI report, import the included Excel workbook into Power BI Desktop and use the **Data preparation**, **Model & measures**, and **Report blueprint** sections as build references.
