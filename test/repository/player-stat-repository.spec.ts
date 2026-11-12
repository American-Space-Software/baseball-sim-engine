import { strict as assert } from "assert"

import BetterSqlite3 from "better-sqlite3"
import { after, afterEach, before, beforeEach, describe, it } from "mocha"

import type { Database } from "better-sqlite3"

import { SchemaService } from "../../src/importer/service/schema-service.js"
import { PlayerStatRepository } from "../../src/ratings/repository/player-stat-repository.js"


class PlayerStatRepositoryTestHarness {

    public readonly hitterId = "101"
    public readonly pitcherId = "201"

    public readonly database: Database
    public readonly repository: PlayerStatRepository

    public constructor() {
        this.database = new BetterSqlite3(":memory:")

        this.database.exec(`
            CREATE TABLE games (
                game_pk INTEGER PRIMARY KEY,
                data TEXT NOT NULL,
                game_date TEXT NOT NULL,
                game_type TEXT NOT NULL
            );

            CREATE TABLE player_appearances (
                game_pk INTEGER NOT NULL,
                player_id INTEGER NOT NULL,
                team_id INTEGER NOT NULL,
                appeared_as_batter INTEGER NOT NULL,
                appeared_as_pitcher INTEGER NOT NULL,
                appeared_as_runner INTEGER NOT NULL,
                appeared_as_fielder INTEGER NOT NULL,
                started_as_batter INTEGER NOT NULL,
                started_as_pitcher INTEGER NOT NULL,
                started_as_fielder INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    player_id
                )
            );

            CREATE TABLE plate_appearances (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                batter_id INTEGER NOT NULL,
                pitcher_id INTEGER NOT NULL,
                event_type TEXT,
                rbi INTEGER NOT NULL,
                is_complete INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index
                )
            );

            CREATE TABLE pitches (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                event_index INTEGER NOT NULL,
                call_code TEXT,
                is_ball INTEGER NOT NULL,
                is_strike INTEGER NOT NULL,
                is_in_play INTEGER NOT NULL,
                zone INTEGER,
                coordinate_p_x REAL,
                coordinate_p_z REAL,
                strike_zone_top REAL,
                strike_zone_bottom REAL,
                trajectory TEXT,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    event_index
                )
            );

            CREATE TABLE runner_movements (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                runner_index INTEGER NOT NULL,
                play_index INTEGER,
                runner_id INTEGER NOT NULL,
                responsible_pitcher_id INTEGER,
                event_type TEXT,
                end_base TEXT,
                is_out INTEGER NOT NULL,
                is_scoring_event INTEGER NOT NULL,
                earned INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    runner_index
                )
            );

            CREATE TABLE fielding_credits (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                runner_index INTEGER NOT NULL,
                credit_index INTEGER NOT NULL,
                player_id INTEGER NOT NULL,
                credit TEXT NOT NULL,
                position_abbreviation TEXT,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    runner_index,
                    credit_index
                )
            );
        `)

        new SchemaService(this.database).load()

        this.repository = new PlayerStatRepository(this.database)

        this.seed()

        this.repository.create(1)
        this.repository.create(2)
        this.repository.create(3)
        this.repository.create(4)
    }

    public close(): void {
        this.database.close()
    }

    private seed(): void {
        this.insertGame(1, "2025-04-01", 2, 5, 201)
        this.insertGame(2, "2025-04-10", 4, 2, undefined, undefined, 201, "R", 30, 40)
        this.insertGame(3, "2026-05-01", 3, 1, undefined, 201)
        this.insertGame(4, "2025-10-05", 6, 1, 201, undefined, undefined, "D")

        this.insertAppearance(1, 101, 10, true, false, false)
        this.insertAppearance(1, 201, 20, false, true, true)
        this.insertAppearance(2, 101, 30, true, false, false)
        this.insertAppearance(2, 201, 40, false, true, true)
        this.insertAppearance(3, 101, 10, true, false, false)
        this.insertAppearance(3, 201, 20, false, true, true)
        this.insertAppearance(4, 101, 10, true, false, false)
        this.insertAppearance(4, 201, 20, false, true, true)

        this.insertPlateAppearance(1, 0, 101, 201, "home_run", 1)
        this.insertPitch(1, 0, 0, "X", false, true, true, 5, "fly_ball")

        this.insertRunnerMovement({
            gamePk: 1,
            atBatIndex: 0,
            runnerIndex: 0,
            playIndex: 0,
            runnerId: 101,
            responsiblePitcherId: 201,
            eventType: "home_run",
            endBase: "score",
            isOut: 0,
            isScoringEvent: 1,
            earned: 1
        })

        this.insertPlateAppearance(2, 0, 101, 201, "single", 2)
        this.insertPitch(2, 0, 0, "X", false, true, true, 14, "ground_ball")

        this.insertRunnerMovement({
            gamePk: 2,
            atBatIndex: 0,
            runnerIndex: 0,
            playIndex: 0,
            runnerId: 999,
            responsiblePitcherId: 201,
            eventType: "grounded_into_double_play",
            endBase: null,
            isOut: 1,
            isScoringEvent: 0,
            earned: 0
        })

        this.insertRunnerMovement({
            gamePk: 2,
            atBatIndex: 0,
            runnerIndex: 1,
            playIndex: 1,
            runnerId: 101,
            responsiblePitcherId: 201,
            eventType: "stolen_base_2b",
            endBase: "2B",
            isOut: 0,
            isScoringEvent: 0,
            earned: 0
        })

        this.insertFieldingCredit(2, 0, 0, 0, 101, "f_putout", "LF")
        this.insertFieldingCredit(2, 0, 0, 1, 101, "f_assist", "LF")

        this.insertPlateAppearance(3, 0, 101, 201, "walk", 0)

        this.insertPitch(3, 0, 0, "C", false, true, false, 5)
        this.insertPitch(3, 0, 1, "S", false, true, false, 14)
        this.insertPitch(3, 0, 2, "B", true, false, false, 14)

        this.insertRunnerMovement({
            gamePk: 3,
            atBatIndex: 0,
            runnerIndex: 0,
            playIndex: 0,
            runnerId: 101,
            responsiblePitcherId: 201,
            eventType: "caught_stealing_2b",
            endBase: null,
            isOut: 1,
            isScoringEvent: 0,
            earned: 0
        })

        this.insertRunnerMovement({
            gamePk: 3,
            atBatIndex: 0,
            runnerIndex: 1,
            playIndex: 1,
            runnerId: 999,
            responsiblePitcherId: 201,
            eventType: "passed_ball",
            endBase: "2B",
            isOut: 0,
            isScoringEvent: 0,
            earned: 0
        })

        this.insertRunnerMovement({
            gamePk: 3,
            atBatIndex: 0,
            runnerIndex: 2,
            playIndex: 2,
            runnerId: 998,
            responsiblePitcherId: 201,
            eventType: "wild_pitch",
            endBase: "2B",
            isOut: 0,
            isScoringEvent: 0,
            earned: 0
        })

        this.insertFieldingCredit(3, 0, 0, 0, 101, "f_assist", "C")
        this.insertFieldingCredit(3, 0, 1, 0, 101, "f_error", "C")

        this.insertPlateAppearance(4, 0, 101, 201, "home_run", 4)
        this.insertPitch(4, 0, 0, "X", false, true, true, 5, "fly_ball")

        this.insertRunnerMovement({
            gamePk: 4,
            atBatIndex: 0,
            runnerIndex: 0,
            playIndex: 0,
            runnerId: 101,
            responsiblePitcherId: 201,
            eventType: "home_run",
            endBase: "score",
            isOut: 0,
            isScoringEvent: 1,
            earned: 1
        })
    }

    private insertGame(gamePk: number, gameDate: string, homeRuns: number, awayRuns: number, winningPitcherId?: number, losingPitcherId?: number, savePitcherId?: number, gameType = "R", homeTeamId = 10, awayTeamId = 20): void {
        this.database.prepare(`
            INSERT INTO games (
                game_pk,
                data,
                game_date,
                game_type
            ) VALUES (
                @gamePk,
                @data,
                @gameDate,
                @gameType
            )
        `).run({
            gamePk,
            gameDate,
            gameType,
            data: JSON.stringify({
                gameData: {
                    game: {
                        type: gameType
                    },
                    teams: {
                        home: { id: homeTeamId, abbreviation: `T${homeTeamId}` },
                        away: { id: awayTeamId, abbreviation: `T${awayTeamId}` }
                    }
                },
                liveData: {
                    linescore: {
                        teams: {
                            home: { runs: homeRuns },
                            away: { runs: awayRuns }
                        }
                    },
                    decisions: {
                        winner: winningPitcherId ? { id: winningPitcherId } : undefined,
                        loser: losingPitcherId ? { id: losingPitcherId } : undefined,
                        save: savePitcherId ? { id: savePitcherId } : undefined
                    }
                }
            })
        })
    }

    private insertAppearance(gamePk: number, playerId: number, teamId: number, appearedAsBatter: boolean, appearedAsPitcher: boolean, startedAsPitcher: boolean): void {
        this.database.prepare(`
            INSERT INTO player_appearances (
                game_pk,
                player_id,
                team_id,
                appeared_as_batter,
                appeared_as_pitcher,
                appeared_as_runner,
                appeared_as_fielder,
                started_as_batter,
                started_as_pitcher,
                started_as_fielder
            ) VALUES (
                @gamePk,
                @playerId,
                @teamId,
                @appearedAsBatter,
                @appearedAsPitcher,
                0,
                @appearedAsBatter,
                @appearedAsBatter,
                @startedAsPitcher,
                @appearedAsBatter
            )
        `).run({
            gamePk,
            playerId,
            teamId,
            appearedAsBatter: appearedAsBatter ? 1 : 0,
            appearedAsPitcher: appearedAsPitcher ? 1 : 0,
            startedAsPitcher: startedAsPitcher ? 1 : 0
        })
    }

    private insertPlateAppearance(gamePk: number, atBatIndex: number, batterId: number, pitcherId: number, eventType: string, rbi: number): void {
        this.database.prepare(`
            INSERT INTO plate_appearances (
                game_pk,
                at_bat_index,
                batter_id,
                pitcher_id,
                event_type,
                rbi,
                is_complete
            ) VALUES (
                @gamePk,
                @atBatIndex,
                @batterId,
                @pitcherId,
                @eventType,
                @rbi,
                1
            )
        `).run({ gamePk, atBatIndex, batterId, pitcherId, eventType, rbi })
    }

    private insertPitch(gamePk: number, atBatIndex: number, eventIndex: number, callCode: string, isBall: boolean, isStrike: boolean, isInPlay: boolean, zone: number, trajectory?: string): void {
        this.database.prepare(`
            INSERT INTO pitches (
                game_pk,
                at_bat_index,
                event_index,
                call_code,
                is_ball,
                is_strike,
                is_in_play,
                zone,
                coordinate_p_x,
                coordinate_p_z,
                strike_zone_top,
                strike_zone_bottom,
                trajectory
            ) VALUES (
                @gamePk,
                @atBatIndex,
                @eventIndex,
                @callCode,
                @isBall,
                @isStrike,
                @isInPlay,
                @zone,
                NULL,
                NULL,
                NULL,
                NULL,
                @trajectory
            )
        `).run({
            gamePk,
            atBatIndex,
            eventIndex,
            callCode,
            isBall: isBall ? 1 : 0,
            isStrike: isStrike ? 1 : 0,
            isInPlay: isInPlay ? 1 : 0,
            zone,
            trajectory: trajectory ?? null
        })
    }

    private insertRunnerMovement(input: {
        gamePk: number
        atBatIndex: number
        runnerIndex: number
        playIndex: number
        runnerId: number
        responsiblePitcherId: number
        eventType: string
        endBase: string | null
        isOut: number
        isScoringEvent: number
        earned: number
    }): void {
        this.database.prepare(`
            INSERT INTO runner_movements (
                game_pk,
                at_bat_index,
                runner_index,
                play_index,
                runner_id,
                responsible_pitcher_id,
                event_type,
                end_base,
                is_out,
                is_scoring_event,
                earned
            ) VALUES (
                @gamePk,
                @atBatIndex,
                @runnerIndex,
                @playIndex,
                @runnerId,
                @responsiblePitcherId,
                @eventType,
                @endBase,
                @isOut,
                @isScoringEvent,
                @earned
            )
        `).run(input)
    }

    private insertFieldingCredit(gamePk: number, atBatIndex: number, runnerIndex: number, creditIndex: number, playerId: number, credit: string, positionAbbreviation: string): void {
        this.database.prepare(`
            INSERT INTO fielding_credits (
                game_pk,
                at_bat_index,
                runner_index,
                credit_index,
                player_id,
                credit,
                position_abbreviation
            ) VALUES (
                @gamePk,
                @atBatIndex,
                @runnerIndex,
                @creditIndex,
                @playerId,
                @credit,
                @positionAbbreviation
            )
        `).run({ gamePk, atBatIndex, runnerIndex, creditIndex, playerId, credit, positionAbbreviation })
    }

}


class PlayerStatRepositoryPerformanceHarness {

    public readonly database: Database
    public readonly repository: PlayerStatRepository

    public constructor() {
        this.database = new BetterSqlite3(":memory:")

        this.database.exec(`
            PRAGMA journal_mode = OFF;
            PRAGMA synchronous = OFF;
            PRAGMA temp_store = MEMORY;

            CREATE TABLE games (
                game_pk INTEGER PRIMARY KEY,
                data TEXT NOT NULL,
                game_date TEXT NOT NULL,
                game_type TEXT NOT NULL
            );

            CREATE TABLE player_appearances (
                game_pk INTEGER NOT NULL,
                player_id INTEGER NOT NULL,
                team_id INTEGER NOT NULL,
                appeared_as_batter INTEGER NOT NULL,
                appeared_as_pitcher INTEGER NOT NULL,
                appeared_as_runner INTEGER NOT NULL,
                appeared_as_fielder INTEGER NOT NULL,
                started_as_batter INTEGER NOT NULL,
                started_as_pitcher INTEGER NOT NULL,
                started_as_fielder INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    player_id
                )
            );

            CREATE TABLE plate_appearances (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                batter_id INTEGER NOT NULL,
                pitcher_id INTEGER NOT NULL,
                event_type TEXT,
                rbi INTEGER NOT NULL,
                is_complete INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index
                )
            );

            CREATE TABLE pitches (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                event_index INTEGER NOT NULL,
                call_code TEXT,
                is_ball INTEGER NOT NULL,
                is_strike INTEGER NOT NULL,
                is_in_play INTEGER NOT NULL,
                zone INTEGER,
                coordinate_p_x REAL,
                coordinate_p_z REAL,
                strike_zone_top REAL,
                strike_zone_bottom REAL,
                trajectory TEXT,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    event_index
                )
            );

            CREATE TABLE runner_movements (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                runner_index INTEGER NOT NULL,
                play_index INTEGER,
                runner_id INTEGER NOT NULL,
                responsible_pitcher_id INTEGER,
                event_type TEXT,
                end_base TEXT,
                is_out INTEGER NOT NULL,
                is_scoring_event INTEGER NOT NULL,
                earned INTEGER NOT NULL,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    runner_index
                )
            );

            CREATE TABLE fielding_credits (
                game_pk INTEGER NOT NULL,
                at_bat_index INTEGER NOT NULL,
                runner_index INTEGER NOT NULL,
                credit_index INTEGER NOT NULL,
                player_id INTEGER NOT NULL,
                credit TEXT NOT NULL,
                position_abbreviation TEXT,

                PRIMARY KEY (
                    game_pk,
                    at_bat_index,
                    runner_index,
                    credit_index
                )
            );
        `)

        new SchemaService(this.database).load()

        this.repository = new PlayerStatRepository(this.database)

        this.seedPerformanceData()
    }

    public close(): void {
        this.database.close()
    }

    public getPerformancePlayerIds(): Set<string> {
        return new Set(
            Array.from(
                {
                    length: 1470
                },
                (_, index) =>
                    String(100000 + index)
            )
        )
    }

    private seedPerformanceData(): void {
        const startedAt = Date.now()

        this.database.exec(`
            WITH RECURSIVE game_numbers(game_number) AS (
                SELECT 0

                UNION ALL

                SELECT game_number + 1
                FROM game_numbers
                WHERE game_number < 43739
            ),
            game_rows AS (
                SELECT
                    game_number + 1 AS game_pk,
                    2008 + CAST(game_number / 2430 AS INTEGER) AS season,
                    game_number % 2430 AS game_in_season,
                    (game_number % 2430) % 30 + 1 AS home_team_id
                FROM game_numbers
            )
            INSERT INTO games (
                game_pk,
                data,
                game_date,
                game_type
            )
            SELECT
                game_pk,
                json_object(
                    'gameData',
                    json_object(
                        'teams',
                        json_object(
                            'home',
                            json_object(
                                'id',
                                home_team_id,
                                'abbreviation',
                                'T' || home_team_id
                            ),
                            'away',
                            json_object(
                                'id',
                                home_team_id % 30 + 1,
                                'abbreviation',
                                'T' || (home_team_id % 30 + 1)
                            )
                        )
                    )
                ),
                printf(
                    '%04d-%02d-%02d',
                    season,
                    1 + CAST(game_in_season / 224 AS INTEGER),
                    1 + game_in_season % 28
                ),
                'R'
            FROM game_rows;
        `)

        this.database.exec(`
            WITH RECURSIVE slots(slot) AS (
                SELECT 0

                UNION ALL

                SELECT slot + 1
                FROM slots
                WHERE slot < 29
            ),
            appearances AS (
                SELECT
                    games.game_pk,
                    (games.game_pk - 1) % 2430 AS game_in_season,
                    slots.slot,
                    CASE
                        WHEN slots.slot < 15
                        THEN ((games.game_pk - 1) % 2430) % 30 + 1
                        ELSE (((games.game_pk - 1) % 2430) % 30 + 1) % 30 + 1
                    END AS team_id
                FROM games
                CROSS JOIN slots
            )
            INSERT INTO player_appearances (
                game_pk,
                player_id,
                team_id,
                appeared_as_batter,
                appeared_as_pitcher,
                appeared_as_runner,
                appeared_as_fielder,
                started_as_batter,
                started_as_pitcher,
                started_as_fielder
            )
            SELECT
                game_pk,
                100000 +
                    (team_id - 1) * 49 +
                    (
                        (
                            CAST(game_in_season / 30 AS INTEGER) * 15 +
                            slot % 15
                        ) % 49
                    ),
                team_id,
                1,
                0,
                0,
                1,
                1,
                0,
                1
            FROM appearances;
        `)

        const columns = this.database.prepare(`
            PRAGMA table_info(player_stats)
        `).all() as {
            name: string
        }[]

        const columnNames = columns.map(column => column.name)

        const selectExpressions = columnNames.map(columnName => {
            switch (columnName) {
                case "game_pk":
                    return "player_appearances.game_pk"

                case "player_id":
                    return "player_appearances.player_id"

                case "game_date":
                    return "games.game_date"

                case "game_type":
                    return "games.game_type"

                case "team_id":
                    return "player_appearances.team_id"

                case "team_abbrev":
                    return "'T' || player_appearances.team_id"

                case "hitting_games":
                    return "1"

                default:
                    return "0"
            }
        })

        this.database.exec(`
            INSERT INTO player_stats (
                ${columnNames.join(",\n                ")}
            )
            SELECT
                ${selectExpressions.join(",\n                ")}
            FROM player_appearances
            INNER JOIN games
                ON games.game_pk = player_appearances.game_pk;
        `)

        const gameCount = this.database.prepare(`
            SELECT COUNT(*) AS count
            FROM games
        `).get() as {
            count: number
        }

        const statCount = this.database.prepare(`
            SELECT COUNT(*) AS count
            FROM player_stats
        `).get() as {
            count: number
        }

        console.log(
            `[PERF] Seeded ${gameCount.count} games and ${statCount.count} player stat rows in ${Date.now() - startedAt}ms.`
        )
    }

}


describe("PlayerStatRepository", function () {

    let harness: PlayerStatRepositoryTestHarness

    beforeEach(function () {
        harness = new PlayerStatRepositoryTestHarness()
    })

    afterEach(function () {
        harness?.close()
    })

    it("materializes one row per player appearance", function () {
        const rows = harness.database.prepare(`
            SELECT player_id AS playerId
            FROM player_stats
            WHERE game_pk = 1
            ORDER BY player_id
        `).all() as { playerId: number }[]

        assert.deepEqual(rows.map(row => row.playerId), [101, 201])
    })

    it("materializes team identity", function () {
        const rows = harness.database.prepare(`
            SELECT
                game_pk AS gamePk,
                player_id AS playerId,
                team_id AS teamId,
                team_abbrev AS teamAbbrev
            FROM player_stats
            WHERE player_id = 101
            ORDER BY game_pk
        `).all()

        assert.deepEqual(rows, [
            { gamePk: 1, playerId: 101, teamId: 10, teamAbbrev: "T10" },
            { gamePk: 2, playerId: 101, teamId: 30, teamAbbrev: "T30" },
            { gamePk: 3, playerId: 101, teamId: 10, teamAbbrev: "T10" },
            { gamePk: 4, playerId: 101, teamId: 10, teamAbbrev: "T10" }
        ])
    })

    it("materializes the game type", function () {
        const rows = harness.database.prepare(`
            SELECT
                game_pk AS gamePk,
                game_type AS gameType
            FROM player_stats
            WHERE player_id = 101
            ORDER BY game_pk
        `).all() as {
            gamePk: number
            gameType: string
        }[]

        assert.deepEqual(rows, [
            { gamePk: 1, gameType: "R" },
            { gamePk: 2, gameType: "R" },
            { gamePk: 3, gameType: "R" },
            { gamePk: 4, gameType: "D" }
        ])
    })

    it("materializes hitter counting stats", function () {
        const row = harness.database.prepare(`
            SELECT
                hitting_games AS hittingGames,
                hitting_pa AS hittingPa,
                hitting_ab AS hittingAb,
                hitting_runs AS hittingRuns,
                hitting_hits AS hittingHits,
                hitting_singles AS hittingSingles,
                hitting_doubles AS hittingDoubles,
                hitting_triples AS hittingTriples,
                hitting_home_runs AS hittingHomeRuns,
                hitting_rbi AS hittingRbi,
                hitting_bb AS hittingBb,
                hitting_so AS hittingSo,
                hitting_hbp AS hittingHbp
            FROM player_stats
            WHERE game_pk = 1
                AND player_id = 101
        `).get()

        assert.deepEqual(row, {
            hittingGames: 1,
            hittingPa: 1,
            hittingAb: 1,
            hittingRuns: 1,
            hittingHits: 1,
            hittingSingles: 0,
            hittingDoubles: 0,
            hittingTriples: 0,
            hittingHomeRuns: 1,
            hittingRbi: 1,
            hittingBb: 0,
            hittingSo: 0,
            hittingHbp: 0
        })
    })

    it("materializes hitter team wins and losses", function () {
        const results = harness.repository.getCareer("2027-01-01", new Set([harness.hitterId]))

        assert.equal(results[0]?.hittingTeamWins, 2)
        assert.equal(results[0]?.hittingTeamLosses, 1)
    })

    it("uses the official plate appearance RBI value", function () {
        const row = harness.database.prepare(`
            SELECT hitting_rbi AS hittingRbi
            FROM player_stats
            WHERE game_pk = 2
                AND player_id = 101
        `).get() as { hittingRbi: number }

        assert.equal(row.hittingRbi, 2)
    })

    it("materializes stolen bases, caught stealing, and steal attempts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.hitterId]))[0]

        assert.ok(result)
        assert.equal(result.hittingSb, 1)
        assert.equal(result.hittingCs, 1)
        assert.equal(result.hittingSbAttempts, 2)
    })

    it("materializes hitter pitch counts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.hitterId]))[0]

        assert.ok(result)
        assert.equal(result.hittingPitches, 5)
        assert.equal(result.hittingBalls, 1)
        assert.equal(result.hittingStrikes, 4)
        assert.equal(result.hittingCalledStrikes, 1)
        assert.equal(result.hittingSwingingStrikes, 1)
        assert.equal(result.hittingSwings, 3)
        assert.equal(result.hittingInZone, 2)
        assert.equal(result.hittingSwingAtBalls, 2)
        assert.equal(result.hittingSwingAtStrikes, 1)
        assert.equal(result.hittingInZoneContact, 1)
        assert.equal(result.hittingOutZoneContact, 1)
        assert.equal(result.hittingBallsInPlay, 2)
    })

    it("materializes hitter batted-ball counts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.hitterId]))[0]

        assert.ok(result)
        assert.equal(result.hittingGroundBalls, 1)
        assert.equal(result.hittingFlyBalls, 1)
        assert.equal(result.hittingLineDrives, 0)
        assert.equal(result.hittingPopups, 0)
    })

    it("materializes fielding stats", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.hitterId]))[0]

        assert.ok(result)
        assert.equal(result.hittingPo, 1)
        assert.equal(result.hittingAssists, 2)
        assert.equal(result.hittingOutfieldAssists, 1)
        assert.equal(result.hittingErrors, 1)
        assert.equal(result.hittingPassedBalls, 1)
        assert.equal(result.hittingCsDefense, 1)
        assert.equal(result.hittingDoublePlays, 1)
    })

    it("materializes pitcher counting stats", function () {
        const row = harness.database.prepare(`
            SELECT
                pitching_games AS pitchingGames,
                pitching_starts AS pitchingStarts,
                pitching_wins AS pitchingWins,
                pitching_losses AS pitchingLosses,
                pitching_outs AS pitchingOuts,
                pitching_ab AS pitchingAb,
                pitching_batters_faced AS pitchingBattersFaced,
                pitching_hits AS pitchingHits,
                pitching_singles AS pitchingSingles,
                pitching_doubles AS pitchingDoubles,
                pitching_triples AS pitchingTriples,
                pitching_runs AS pitchingRuns,
                pitching_earned_runs AS pitchingEarnedRuns,
                pitching_home_runs AS pitchingHomeRuns,
                pitching_bb AS pitchingBb,
                pitching_so AS pitchingSo,
                pitching_hbp AS pitchingHbp
            FROM player_stats
            WHERE game_pk = 1
                AND player_id = 201
        `).get()

        assert.deepEqual(row, {
            pitchingGames: 1,
            pitchingStarts: 1,
            pitchingWins: 1,
            pitchingLosses: 0,
            pitchingOuts: 0,
            pitchingAb: 1,
            pitchingBattersFaced: 1,
            pitchingHits: 1,
            pitchingSingles: 0,
            pitchingDoubles: 0,
            pitchingTriples: 0,
            pitchingRuns: 1,
            pitchingEarnedRuns: 1,
            pitchingHomeRuns: 1,
            pitchingBb: 0,
            pitchingSo: 0,
            pitchingHbp: 0
        })
    })

    it("materializes official pitcher decisions and saves", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))[0]

        assert.ok(result)
        assert.equal(result.pitchingWins, 1)
        assert.equal(result.pitchingLosses, 1)
        assert.equal(result.pitchingSaves, 1)
    })

    it("materializes complete games and shutouts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))[0]

        assert.ok(result)
        assert.equal(result.pitchingCg, 3)
        assert.equal(result.pitchingSho, 2)
    })

    it("materializes wild pitches", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))[0]

        assert.ok(result)
        assert.equal(result.pitchingWildPitches, 1)
    })

    it("materializes pitcher pitch counts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))[0]

        assert.ok(result)
        assert.equal(result.pitchingPitches, 5)
        assert.equal(result.pitchingBalls, 1)
        assert.equal(result.pitchingStrikes, 4)
        assert.equal(result.pitchingCalledStrikes, 1)
        assert.equal(result.pitchingSwingingStrikes, 1)
        assert.equal(result.pitchingSwings, 3)
        assert.equal(result.pitchingInZone, 2)
        assert.equal(result.pitchingSwingAtBalls, 2)
        assert.equal(result.pitchingSwingAtStrikes, 1)
        assert.equal(result.pitchingInZoneContact, 1)
        assert.equal(result.pitchingOutZoneContact, 1)
        assert.equal(result.pitchingBallsInPlay, 2)
    })

    it("materializes pitcher batted-ball counts", function () {
        const result = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))[0]

        assert.ok(result)
        assert.equal(result.pitchingGroundBalls, 1)
        assert.equal(result.pitchingFlyBalls, 1)
        assert.equal(result.pitchingLineDrives, 0)
        assert.equal(result.pitchingPopups, 0)
    })

    it("replaces existing materialized stats when a game is created again", function () {
        harness.database.prepare(`
            UPDATE player_stats
            SET
                hitting_hits = 999,
                game_type = 'D',
                team_id = 999,
                team_abbrev = 'OLD'
            WHERE game_pk = 1
                AND player_id = 101
        `).run()

        harness.repository.create(1)

        const row = harness.database.prepare(`
            SELECT
                hitting_hits AS hittingHits,
                game_type AS gameType,
                team_id AS teamId,
                team_abbrev AS teamAbbrev
            FROM player_stats
            WHERE game_pk = 1
                AND player_id = 101
        `).get() as {
            hittingHits: number
            gameType: string
            teamId: number
            teamAbbrev: string
        }

        assert.deepEqual(row, {
            hittingHits: 1,
            gameType: "R",
            teamId: 10,
            teamAbbrev: "T10"
        })
    })

    it("returns career totals before the exclusive end date", function () {
        const results = harness.repository.getCareer("2026-01-01", new Set([harness.hitterId]))

        assert.equal(results.length, 1)

        const result = results[0]

        assert.ok(result)
        assert.equal(result.hittingGames, 2)
        assert.equal(result.hittingPa, 2)
        assert.equal(result.hittingAb, 2)
        assert.equal(result.hittingHits, 2)
        assert.equal(result.hittingSingles, 1)
        assert.equal(result.hittingHomeRuns, 1)
        assert.equal(result.hittingRuns, 1)
        assert.equal(result.hittingRbi, 3)
        assert.equal(result.hittingSb, 1)
        assert.equal(result.hittingCs, 0)
        assert.equal(result.hittingSbAttempts, 1)
    })

    it("does not include a game on the exclusive cutoff date", function () {
        const results = harness.repository.getCareer("2026-05-01", new Set([harness.hitterId]))

        assert.equal(results.length, 1)
        assert.equal(results[0]?.hittingGames, 2)
        assert.equal(results[0]?.hittingBb, 0)
        assert.equal(results[0]?.hittingCs, 0)
    })

    it("returns hitter season totals by team in chronological order", function () {
        const results = harness.repository.getSeasons("2027-01-01", new Set([harness.hitterId]))

        assert.equal(results.length, 3)

        assert.equal(results[0]?.season, 2025)
        assert.equal(results[0]?.teamId, 10)
        assert.equal(results[0]?.teamAbbrev, "T10")
        assert.equal(results[0]?.hittingGames, 1)
        assert.equal(results[0]?.hittingHits, 1)
        assert.equal(results[0]?.hittingRbi, 1)
        assert.equal(results[0]?.hittingSb, 0)

        assert.equal(results[1]?.season, 2025)
        assert.equal(results[1]?.teamId, 30)
        assert.equal(results[1]?.teamAbbrev, "T30")
        assert.equal(results[1]?.hittingGames, 1)
        assert.equal(results[1]?.hittingHits, 1)
        assert.equal(results[1]?.hittingRbi, 2)
        assert.equal(results[1]?.hittingSb, 1)

        assert.equal(results[2]?.season, 2026)
        assert.equal(results[2]?.teamId, 10)
        assert.equal(results[2]?.teamAbbrev, "T10")
        assert.equal(results[2]?.hittingGames, 1)
        assert.equal(results[2]?.hittingPa, 1)
        assert.equal(results[2]?.hittingAb, 0)
        assert.equal(results[2]?.hittingBb, 1)
        assert.equal(results[2]?.hittingCs, 1)
    })

    it("orders teams within a season by the player's latest game for each team", function () {
        harness.database.prepare(`
            INSERT INTO games (
                game_pk,
                data,
                game_date,
                game_type
            ) VALUES (
                5,
                @data,
                '2025-05-01',
                'R'
            )
        `).run({
            data: JSON.stringify({
                gameData: {
                    teams: {
                        home: { id: 5, abbreviation: "T5" },
                        away: { id: 20, abbreviation: "T20" }
                    }
                },
                liveData: {
                    linescore: {
                        teams: {
                            home: { runs: 1 },
                            away: { runs: 0 }
                        }
                    },
                    decisions: {}
                }
            })
        })

        harness.database.prepare(`
            INSERT INTO player_appearances (
                game_pk,
                player_id,
                team_id,
                appeared_as_batter,
                appeared_as_pitcher,
                appeared_as_runner,
                appeared_as_fielder,
                started_as_batter,
                started_as_pitcher,
                started_as_fielder
            ) VALUES (
                5,
                101,
                5,
                1,
                0,
                0,
                1,
                1,
                0,
                1
            )
        `).run()

        harness.repository.create(5)

        const results = harness.repository.getSeasons("2026-01-01", new Set([harness.hitterId]))

        assert.deepEqual(
            results.map(row => row.teamId),
            [10, 30, 5]
        )
    })

    it("returns pitcher season totals by team in chronological order", function () {
        const results = harness.repository.getSeasons("2027-01-01", new Set([harness.pitcherId]))

        assert.equal(results.length, 3)

        assert.equal(results[0]?.season, 2025)
        assert.equal(results[0]?.teamId, 20)
        assert.equal(results[0]?.teamAbbrev, "T20")
        assert.equal(results[0]?.pitchingGames, 1)
        assert.equal(results[0]?.pitchingStarts, 1)
        assert.equal(results[0]?.pitchingWins, 1)
        assert.equal(results[0]?.pitchingLosses, 0)
        assert.equal(results[0]?.pitchingHits, 1)
        assert.equal(results[0]?.pitchingRuns, 1)
        assert.equal(results[0]?.pitchingEarnedRuns, 1)
        assert.equal(results[0]?.pitchingSaves, 0)

        assert.equal(results[1]?.season, 2025)
        assert.equal(results[1]?.teamId, 40)
        assert.equal(results[1]?.teamAbbrev, "T40")
        assert.equal(results[1]?.pitchingGames, 1)
        assert.equal(results[1]?.pitchingStarts, 1)
        assert.equal(results[1]?.pitchingWins, 0)
        assert.equal(results[1]?.pitchingLosses, 0)
        assert.equal(results[1]?.pitchingHits, 1)
        assert.equal(results[1]?.pitchingRuns, 0)
        assert.equal(results[1]?.pitchingEarnedRuns, 0)
        assert.equal(results[1]?.pitchingSaves, 1)

        assert.equal(results[2]?.season, 2026)
        assert.equal(results[2]?.teamId, 20)
        assert.equal(results[2]?.teamAbbrev, "T20")
        assert.equal(results[2]?.pitchingGames, 1)
        assert.equal(results[2]?.pitchingLosses, 1)
        assert.equal(results[2]?.pitchingBb, 1)
        assert.equal(results[2]?.pitchingWildPitches, 1)
    })

    it("returns all players when no player filter is provided", function () {
        const results = harness.repository.getCareer("2027-01-01")

        assert.equal(results.length, 2)
        assert.equal(results.some(row => row.playerId === harness.hitterId), true)
        assert.equal(results.some(row => row.playerId === harness.pitcherId), true)
    })

    it("limits career totals to the requested players", function () {
        const results = harness.repository.getCareer("2027-01-01", new Set([harness.pitcherId]))

        assert.equal(results.length, 1)
        assert.equal(results[0]?.playerId, harness.pitcherId)
    })

    it("returns an empty array for a player with no stats", function () {
        const results = harness.repository.getCareer("2027-01-01", new Set(["9999"]))

        assert.deepEqual(results, [])
    })

    it("materializes postseason stats but excludes them from career totals", function () {
        const postseasonRow = harness.database.prepare(`
            SELECT
                hitting_games AS hittingGames,
                hitting_home_runs AS hittingHomeRuns,
                hitting_rbi AS hittingRbi
            FROM player_stats
            WHERE game_pk = 4
                AND player_id = 101
        `).get() as {
            hittingGames: number
            hittingHomeRuns: number
            hittingRbi: number
        }

        assert.deepEqual(
            postseasonRow,
            {
                hittingGames: 1,
                hittingHomeRuns: 1,
                hittingRbi: 4
            }
        )

        const result = harness.repository.getCareer(
            "2027-01-01",
            new Set([
                harness.hitterId
            ])
        )[0]

        assert.ok(result)
        assert.equal(result.hittingGames, 3)
        assert.equal(result.hittingHomeRuns, 1)
        assert.equal(result.hittingRbi, 3)
    })

    it("excludes postseason stats from season totals", function () {
        const results = harness.repository.getSeasons(
            "2027-01-01",
            new Set([
                harness.hitterId
            ])
        )

        assert.equal(results.length, 3)

        const seasonResults = results.filter(row => row.season === 2025)

        assert.equal(seasonResults.length, 2)
        assert.equal(seasonResults.reduce((games, row) => games + row.hittingGames, 0), 2)
        assert.equal(seasonResults.reduce((homeRuns, row) => homeRuns + row.hittingHomeRuns, 0), 1)
        assert.equal(seasonResults.reduce((rbi, row) => rbi + row.hittingRbi, 0), 3)
    })

    it("deletes materialized stats for a game", function () {
        harness.repository.deleteByGame(2)

        const row = harness.database.prepare(`
            SELECT COUNT(*) AS count
            FROM player_stats
            WHERE game_pk = 2
        `).get() as { count: number }

        assert.equal(row.count, 0)
    })

    it("returns player stats within a date range", function () {
        const results = harness.repository.getForDateRange(
            "2025-04-10",
            "2026-01-01",
            new Set([harness.hitterId])
        )

        assert.equal(results.length, 1)
        assert.equal(results[0]?.hittingGames, 1)
        assert.equal(results[0]?.hittingHits, 1)
        assert.equal(results[0]?.hittingSingles, 1)
        assert.equal(results[0]?.hittingHomeRuns, 0)
        assert.equal(results[0]?.hittingRbi, 2)
        assert.equal(results[0]?.hittingSb, 1)
    })

    it("includes the start date and excludes the end date", function () {
        const results = harness.repository.getForDateRange(
            "2025-04-01",
            "2025-04-10",
            new Set([harness.hitterId])
        )

        assert.equal(results.length, 1)
        assert.equal(results[0]?.hittingGames, 1)
        assert.equal(results[0]?.hittingHomeRuns, 1)
        assert.equal(results[0]?.hittingRbi, 1)
    })

    it("aggregates stats across teams", function () {
        const results = harness.repository.getForDateRange(
            "2025-04-01",
            "2025-05-01",
            new Set([harness.hitterId])
        )

        assert.equal(results.length, 1)
        assert.equal(results[0]?.hittingGames, 2)
        assert.equal(results[0]?.hittingHits, 2)
        assert.equal(results[0]?.hittingRbi, 3)
        assert.equal(results[0]?.hittingSb, 1)
    })

    it("excludes postseason games", function () {
        const results = harness.repository.getForDateRange(
            "2025-01-01",
            "2026-01-01",
            new Set([harness.hitterId])
        )

        assert.equal(results.length, 1)
        assert.equal(results[0]?.hittingGames, 2)
        assert.equal(results[0]?.hittingHomeRuns, 1)
        assert.equal(results[0]?.hittingRbi, 3)
    })

    it("filters by player ID", function () {
        const results = harness.repository.getForDateRange(
            "2025-01-01",
            "2027-01-01",
            new Set([harness.pitcherId])
        )

        assert.equal(results.length, 1)
        assert.equal(results[0]?.playerId, harness.pitcherId)
    })

    it("returns an empty array when no stats exist in the range", function () {
        const results = harness.repository.getForDateRange(
            "2025-06-01",
            "2025-07-01",
            new Set([harness.hitterId])
        )

        assert.deepEqual(results, [])
    })    

})


describe("PlayerStatRepository performance diagnostics", function () {

    let harness: PlayerStatRepositoryPerformanceHarness
    let playerIds: Set<string>

    before(function () {
        this.timeout(0)

        harness = new PlayerStatRepositoryPerformanceHarness()
        playerIds = harness.getPerformancePlayerIds()
    })

    after(function () {
        harness?.close()
    })

    it("diagnoses getSeasons query plan against historical data", function () {
        this.timeout(0)

        const plan = harness.database.prepare(`
            EXPLAIN QUERY PLAN
            SELECT
                player_stats.player_id,
                player_stats.team_id,
                player_stats.team_abbrev,
                CAST(SUBSTR(player_stats.game_date, 1, 4) AS INTEGER)
            FROM player_stats
            WHERE player_stats.game_date < @endDateExclusive
                AND player_stats.game_type = 'R'
                AND player_stats.player_id IN (
                    SELECT CAST(value AS INTEGER)
                    FROM json_each(@playerIds)
                )
            GROUP BY
                player_stats.player_id,
                player_stats.team_id,
                player_stats.team_abbrev,
                SUBSTR(player_stats.game_date, 1, 4)
        `).all({
            endDateExclusive: "2026-01-01",
            playerIds: JSON.stringify(Array.from(playerIds).map(Number))
        })

        console.log(
            "[PERF] getSeasons query plan:",
            plan
        )

        assert.ok(plan.length > 0)
    })

    it("diagnoses getSeasons against historical data", function () {
        this.timeout(0)

        const startedAt = Date.now()

        const results = harness.repository.getSeasons(
            "2026-01-01",
            playerIds
        )

        console.log(
            `[PERF] Historical-table getSeasons: ${results.length} season/team rows in ${Date.now() - startedAt}ms.`
        )

        assert.equal(results.length, 26460)
        assert.equal(results[0]?.season, 2008)
        assert.ok(results[0]?.teamId)
        assert.ok(results[0]?.teamAbbrev)
    })

})

