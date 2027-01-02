# How does a full history affect the family dashboard?

[Recorded GitHub run](https://github.com/n3h4a/aangan/actions/runs/53267860486/job/164961376191) · [Benchmark source](../scripts/coordination-bench.mjs) · [Workflow](../.github/workflows/frontend.yml)

The run used a disposable PostgreSQL 17.12 database in GitHub Actions, Node 24.24.0, four available CPU cores on an AMD EPYC 9V45 host and 15,983 MiB reported memory. The database ended at 13,751,987 bytes. The benchmark script took 712 ms including fixture expansion and the race. This excludes package installation, migrations and container start.

| Operation | Measured samples | Median | 95th percentile | Slowest | Last response size |
| --- | ---: | ---: | ---: | ---: | ---: |
| Read a seeded dashboard | 100 | 0.25 ms | 0.43 ms | 0.63 ms | 2,069 B |
| Read after adding 10,000 notes | 100 | 1.04 ms | 1.17 ms | 1.32 ms | 19,896 B |
| Accept a handoff | 50 | 0.56 ms | 1.29 ms | 9.72 ms | — |

## What ran

1. Clone the migrated test database after checking the fictional seed. Set the test identity on each connection and use the authenticated role for application calls. No customer records or hosted connection strings enter this job.
2. Time the PostgreSQL dashboard function from the Node client through receipt of the result. Warm up ten times before each sample, then make 100 sequential reads. Measure response size by serialising the returned JSON in UTF-8. The large fixture adds hourly notes for one parent and checks that only the newest 100 check-ins are returned.
3. Inspect a representative newest-first read with `EXPLAIN (ANALYZE, BUFFERS)`. The plan below is for the history slice alone. The dashboard timing above includes the entire snapshot.
4. Have two helpers offer and accept 50 separate tasks. Measure the acceptance call only, checking the new owner and version after each one. Percentiles use nearest rank.
5. Create a deliberately oversized fictional household roster for the race. Hold one unowned task at version 1 under a row lock. Use 50 distinct helper identities and database connections. A separate observer checks that all 50 sessions are waiting before release.

```text
Limit (actual time=0.004..0.017 rows=100 loops=1)
  Buffers: shared hit=4
  -> Index Scan using recent_check_ins on check_ins
     (actual time=0.004..0.012 rows=100 loops=1)
Execution Time: 0.025 ms
```

**One claim succeeded and 49 were stale.** Repeating the winning request returned the original response. The resulting task had one owner, version 2 and one receipt. The job fails on an incorrect result or if it cannot observe all 50 waiting sessions.

## Refresh behaviour

[The policy test](../tests/refresh.spec.ts) advances a simulated clock through two minutes of identical visible snapshots. It counts scheduled follow-ups, excluding the initial read, focus events, retries and network time. The former fixed interval schedules 60 reads. The new policy schedules 16. An open call or pending offer keeps the short interval. A held read and offline recovery are tested separately. [Design and trade-offs](ADR-003.md).

## Reproduce and interpret

Run **Aangan checks** on a branch or pull request. In the **postgres** job open **Measure snapshots and handoffs, then race 50 claims**. The job summary includes the machine, timings, bytes and outcome. Search the step log for `HISTORY PLAN`. In **verify**, search the browser test output for `SYNC` to see the simulated schedule and time from reconnection to the shared update becoming visible.

Timing varies across shared runners. A [second run](https://github.com/n3h4a/aangan/actions/runs/53268103202/job/164962132848) measured 2.17 ms for the large read and 2.26 ms for acceptance at p95. These are warm database calls within one runner. The measurement excludes the public network, Cloudflare, hosted Auth, PostgREST and phone rendering. A single contested task does not establish sustainable throughput or adoption. Measure real-device end-to-end percentiles separately during a consenting pilot.
