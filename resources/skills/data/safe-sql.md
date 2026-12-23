## Steps

1. Read the schema first: tables, columns, keys and indexes. Never guess a column name.
2. Say in one sentence what the query will count, including what's left out.
3. Write it in small named steps (`WITH …`), one idea in each.
4. Try it with a `LIMIT` first. Check that the number of rows makes sense before and after each join.
5. Check one result by hand with a simple query.

## Rules

- Only `SELECT`. For anything that changes data or tables, write it, explain it, and let the person run it.
- Use a copy or a read-only account when there is one.
- Watch for joins that repeat rows, empty values in a `NOT IN`, dates without a time zone, and dividing whole numbers.
- Look at the plan (`EXPLAIN`) before running something large on a live database.
- Pass values as parameters. Never paste user input into a query.
- If you can't reach the database, work from the tables you were given, say that the query is untested, and give the checks to run with it.

## What to give back

The answer, the query with a comment on each step, and what you assumed.
