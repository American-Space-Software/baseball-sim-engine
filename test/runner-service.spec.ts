import assert from "assert"
import seedrandom from "seedrandom"

import {
    BaseResult,
    Contact,
    PlayResult,
    Position,
    ShallowDeep,
    ThrowResult
} from "../src/sim/service/enums.js"

import {
    GameInfo,
    GamePlayers,
    SimRolls,
    SimService
} from "../src/sim/service/sim-service.js"

import {
    RollChartService
} from "../src/sim/service/roll-chart-service.js"

import {
    RunnerService
} from "../src/sim/service/runner-service.js"

import {
    SubstitutionService
} from "../src/sim/service/substitution-service.js"

import type {
    GamePlayer,
    PitchEnvironmentTarget,
    RunnerEvent,
    RunnerResult
} from "../src/sim/service/interfaces.js"

import {
    BaselineGameService
} from "../src/importer/service/baseline-game-service.js"

import pitchEnvironmentTargetJson from "../src/sim/_pitch_environment_target.json" with { type: "json" }

const pitchEnvironment = pitchEnvironmentTargetJson as unknown as PitchEnvironmentTarget

const rollChartService = new RollChartService()
const simRolls = new SimRolls(rollChartService)
const gamePlayers = new GamePlayers()
const runnerService = new RunnerService(simRolls)
const gameInfo = new GameInfo(gamePlayers)
const substitutionService = new SubstitutionService()
const simService = new SimService(rollChartService, simRolls, runnerService, gameInfo, substitutionService, pitchEnvironment)
const baselineGameService = new BaselineGameService(simService)

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

const buildScenario = (runnerCount: number, outs: number, armRating = 100, speedRating = 100) => {
    const target = clone(pitchEnvironment)

    target.running.advancement.runnerOnFirstToThirdOnSingle = 0
    target.running.advancement.runnerOnSecondToHomeOnSingle = 0

    const game = baselineGameService.buildStartedBaselineGame(
        target,
        "runner-management"
    )

    const offense = game.away
    const defense = game.home

    const hitter = offense.players.find(
        p => p.currentPosition === Position.RIGHT_FIELD
    )

    const firstRunner = offense.players.find(
        p => p.currentPosition === Position.FIRST_BASE
    )

    const secondRunner = offense.players.find(
        p => p.currentPosition === Position.SECOND_BASE
    )

    const thirdRunner = offense.players.find(
        p => p.currentPosition === Position.THIRD_BASE
    )

    const pitcher = defense.players.find(
        p => p.currentPosition === Position.PITCHER
    )

    assert.ok(hitter)
    assert.ok(firstRunner)
    assert.ok(secondRunner)
    assert.ok(thirdRunner)
    assert.ok(pitcher)

    const runner1B = runnerCount >= 1 ? firstRunner : undefined
    const runner2B = runnerCount >= 2 ? secondRunner : undefined
    const runner3B = runnerCount >= 3 ? thirdRunner : undefined

    pitcher.hittingRatings.arm = armRating
    pitcher.hittingRatings.defense = armRating

    hitter.hittingRatings.speed = speedRating
    firstRunner.hittingRatings.speed = speedRating
    secondRunner.hittingRatings.speed = speedRating
    thirdRunner.hittingRatings.speed = speedRating

    offense.runner1BId = runner1B?._id
    offense.runner2BId = runner2B?._id
    offense.runner3BId = runner3B?._id

    const runnerResult: RunnerResult = {
        first: runner1B?._id,
        second: runner2B?._id,
        third: runner3B?._id,
        scored: [],
        out: []
    }

    const halfInningRunnerEvents: RunnerEvent[] = []

    for (let i = 0; i < outs; i++) {
        halfInningRunnerEvents.push({
            runner: {
                _id: `previous-out-${i}`
            },
            movement: {
                isOut: true,
                start: BaseResult.HOME,
                end: BaseResult.FIRST
            }
        } as RunnerEvent)
    }

    return {
        game: game,
        target: target,
        offense: offense,
        defense: defense,
        hitter: hitter,
        pitcher: pitcher,
        fielder: pitcher,
        runner1B: runner1B,
        runner2B: runner2B,
        runner3B: runner3B,
        runnerResult: runnerResult,
        halfInningRunnerEvents: halfInningRunnerEvents
    }
}

const assertRunnerIntegrity = (before: RunnerResult, after: RunnerResult, hitter: GamePlayer): void => {
    const expectedIds = [
        before.first,
        before.second,
        before.third,
        hitter._id
    ].filter(Boolean)

    const baseIds = [
        after.first,
        after.second,
        after.third
    ].filter(Boolean)

    const actualIds = [
        ...baseIds,
        ...after.scored,
        ...after.out
    ]

    assert.equal(
        new Set(baseIds).size,
        baseIds.length,
        "A runner occupies multiple bases."
    )

    assert.equal(
        new Set(actualIds).size,
        actualIds.length,
        "A runner has multiple outcomes on the same play."
    )

    for (const playerId of expectedIds) {
        assert.ok(
            actualIds.includes(playerId),
            `Player ${playerId} disappeared during the play.`
        )
    }

    for (const playerId of actualIds) {
        assert.ok(
            expectedIds.includes(playerId),
            `Unexpected player ${playerId} appeared during the play.`
        )
    }

    assert.equal(
        actualIds.length,
        expectedIds.length,
        "The number of players changed during the play."
    )
}

const executeGroundball = (scenario: ReturnType<typeof buildScenario>, playResult: PlayResult, rng: () => number): RunnerEvent[] => {
    return runnerService.getRunnerEvents(
        rng,
        scenario.runnerResult,
        scenario.halfInningRunnerEvents,
        [],
        scenario.target,
        playResult,
        Contact.GROUNDBALL,
        ShallowDeep.NORMAL,
        scenario.hitter,
        scenario.fielder,
        scenario.runner1B,
        scenario.runner2B,
        scenario.runner3B,
        scenario.offense,
        scenario.defense,
        scenario.pitcher,
        0
    )
}

describe("Baseball Sim Engine Runner Management", () => {

    describe("Groundball Singles", () => {

        for (let outs = 0; outs <= 2; outs++) {

            it(`should advance a runner from first on a groundball single with ${outs} outs`, () => {
                const scenario = buildScenario(1, outs)
                const before = clone(scenario.runnerResult)

                executeGroundball(
                    scenario,
                    PlayResult.SINGLE,
                    () => 0.5
                )

                assertRunnerIntegrity(
                    before,
                    scenario.runnerResult,
                    scenario.hitter
                )

                assert.equal(
                    scenario.runnerResult.first,
                    scenario.hitter._id
                )

                assert.equal(
                    scenario.runnerResult.second,
                    scenario.runner1B._id
                )

                assert.equal(
                    scenario.runnerResult.third,
                    undefined
                )

                assert.deepEqual(
                    scenario.runnerResult.scored,
                    []
                )

                assert.deepEqual(
                    scenario.runnerResult.out,
                    []
                )
            })

            it(`should advance runners from first and second on a groundball single with ${outs} outs`, () => {
                const scenario = buildScenario(2, outs)
                const before = clone(scenario.runnerResult)

                executeGroundball(
                    scenario,
                    PlayResult.SINGLE,
                    () => 0.5
                )

                assertRunnerIntegrity(
                    before,
                    scenario.runnerResult,
                    scenario.hitter
                )

                assert.equal(
                    scenario.runnerResult.first,
                    scenario.hitter._id
                )

                assert.equal(
                    scenario.runnerResult.second,
                    scenario.runner1B._id
                )

                assert.equal(
                    scenario.runnerResult.third,
                    scenario.runner2B._id
                )

                assert.deepEqual(
                    scenario.runnerResult.scored,
                    []
                )

                assert.deepEqual(
                    scenario.runnerResult.out,
                    []
                )
            })

            it(`should advance all forced runners on a bases-loaded groundball single with ${outs} outs`, () => {
                const scenario = buildScenario(3, outs)
                const before = clone(scenario.runnerResult)

                executeGroundball(
                    scenario,
                    PlayResult.SINGLE,
                    () => 0.5
                )

                assertRunnerIntegrity(
                    before,
                    scenario.runnerResult,
                    scenario.hitter
                )

                assert.equal(
                    scenario.runnerResult.first,
                    scenario.hitter._id
                )

                assert.equal(
                    scenario.runnerResult.second,
                    scenario.runner1B._id
                )

                assert.equal(
                    scenario.runnerResult.third,
                    scenario.runner2B._id
                )

                assert.deepEqual(
                    scenario.runnerResult.scored,
                    [scenario.runner3B._id]
                )

                assert.deepEqual(
                    scenario.runnerResult.out,
                    []
                )
            })
        }
    })

    describe("Groundball Throws to First", () => {

        for (let runnerCount = 1; runnerCount <= 3; runnerCount++) {

            it(`should preserve ${runnerCount} existing runners when the batter beats a two-out throw to first`, () => {
                const scenario = buildScenario(runnerCount, 2)
                const before = clone(scenario.runnerResult)

                const originalThrow = simRolls.getThrowResult

                simRolls.getThrowResult = () => ({
                    roll: 50,
                    result: ThrowResult.SAFE
                })

                try {
                    executeGroundball(
                        scenario,
                        PlayResult.OUT,
                        () => 0.5
                    )
                } finally {
                    simRolls.getThrowResult = originalThrow
                }

                assertRunnerIntegrity(
                    before,
                    scenario.runnerResult,
                    scenario.hitter
                )

                assert.equal(
                    scenario.runnerResult.first,
                    scenario.hitter._id
                )

                assert.equal(
                    scenario.runnerResult.second,
                    scenario.runner1B._id
                )

                assert.equal(
                    scenario.runnerResult.third,
                    scenario.runner2B?._id
                )

                assert.deepEqual(
                    scenario.runnerResult.scored,
                    scenario.runner3B
                        ? [scenario.runner3B._id]
                        : []
                )

                assert.deepEqual(
                    scenario.runnerResult.out,
                    []
                )
            })

            it(`should preserve ${runnerCount} existing runners when a two-out throw to first results in an error`, () => {
                const scenario = buildScenario(runnerCount, 2)
                const before = clone(scenario.runnerResult)

                const originalThrow = simRolls.getThrowResult

                simRolls.getThrowResult = () => ({
                    roll: 1,
                    result: ThrowResult.SAFE
                })

                let events: RunnerEvent[] = []

                try {
                    events = executeGroundball(
                        scenario,
                        PlayResult.OUT,
                        () => 0.5
                    )
                } finally {
                    simRolls.getThrowResult = originalThrow
                }

                assertRunnerIntegrity(
                    before,
                    scenario.runnerResult,
                    scenario.hitter
                )

                assert.ok(
                    events.some(event => event.isError),
                    "Expected a throwing error."
                )

                assert.ok(
                    !scenario.runnerResult.out.includes(
                        scenario.hitter._id
                    )
                )
            })

            it(`should record the third out at first without scoring any of ${runnerCount} existing runners`, () => {
                const scenario = buildScenario(runnerCount, 2)

                const originalThrow = simRolls.getThrowResult

                simRolls.getThrowResult = () => ({
                    roll: 100,
                    result: ThrowResult.OUT
                })

                let events: RunnerEvent[] = []

                try {
                    events = executeGroundball(
                        scenario,
                        PlayResult.OUT,
                        () => 0.5
                    )
                } finally {
                    simRolls.getThrowResult = originalThrow
                }

                assert.deepEqual(
                    scenario.runnerResult.scored,
                    []
                )

                assert.deepEqual(
                    scenario.runnerResult.out,
                    [scenario.hitter._id]
                )

                const totalOuts =
                    scenario.halfInningRunnerEvents.filter(
                        event => event.movement?.isOut
                    ).length +
                    events.filter(
                        event => event.movement?.isOut
                    ).length

                assert.equal(totalOuts, 3)
            })
        }
    })

    describe("Groundball Runner Integrity With Different Ratings", () => {

        const ratingScenarios = [
            {
                name: "average ratings",
                arm: 100,
                speed: 100
            },
            {
                name: "low pitcher ratings",
                arm: 15,
                speed: 100
            },
            {
                name: "low runner speed",
                arm: 100,
                speed: 15
            },
            {
                name: "low pitcher and runner ratings",
                arm: 15,
                speed: 15
            },
            {
                name: "very low pitcher ratings",
                arm: 1,
                speed: 100
            },
            {
                name: "very low pitcher ratings and high runner speed",
                arm: 1,
                speed: 170
            }
        ]

        for (const ratings of ratingScenarios) {

            for (let outs = 0; outs <= 2; outs++) {

                for (let runnerCount = 1; runnerCount <= 3; runnerCount++) {

                    it(`should preserve runners with ${ratings.name}, ${runnerCount} runners and ${outs} outs`, () => {
                        const rolls = [
                            0.01,
                            0.05,
                            0.10,
                            0.25,
                            0.50,
                            0.75,
                            0.95,
                            0.99
                        ]

                        for (const roll of rolls) {
                            const scenario = buildScenario(
                                runnerCount,
                                outs,
                                ratings.arm,
                                ratings.speed
                            )

                            const before = clone(
                                scenario.runnerResult
                            )

                            const events = executeGroundball(
                                scenario,
                                PlayResult.OUT,
                                () => roll
                            )

                            const totalOuts =
                                scenario.halfInningRunnerEvents.filter(
                                    event => event.movement?.isOut
                                ).length +
                                events.filter(
                                    event => event.movement?.isOut
                                ).length

                            assert.ok(
                                totalOuts <= 3,
                                `More than three outs recorded with roll ${roll}.`
                            )

                            const baseIds = [
                                scenario.runnerResult.first,
                                scenario.runnerResult.second,
                                scenario.runnerResult.third
                            ].filter(Boolean)

                            assert.equal(
                                new Set(baseIds).size,
                                baseIds.length
                            )

                            if (totalOuts < 3) {
                                assertRunnerIntegrity(
                                    before,
                                    scenario.runnerResult,
                                    scenario.hitter
                                )
                            }
                        }
                    })
                }
            }
        }
    })

    describe("Complete Game Runner Integrity", () => {

        const ratingScenarios = [
            {
                name: "average pitchers",
                arm: 100,
                defense: 100
            },
            {
                name: "low-rated pitchers",
                arm: 15,
                defense: 15
            },
            {
                name: "very low-rated pitchers",
                arm: 1,
                defense: 1
            }
        ]

        for (const ratings of ratingScenarios) {

            it(`should complete 100 games with ${ratings.name} without losing runners`, () => {

                for (let gameIndex = 0; gameIndex < 100; gameIndex++) {
                    const seed = `runner-integrity-${ratings.name}-${gameIndex}`

                    const game = baselineGameService.buildStartedBaselineGame(
                        clone(pitchEnvironment),
                        seed
                    )

                    const rng = seedrandom(seed)

                    const players = [
                        ...game.away.players,
                        ...game.home.players
                    ]

                    for (const player of players) {
                        if (player.positions.includes(Position.PITCHER)) {
                            player.hittingRatings.arm = ratings.arm
                            player.hittingRatings.defense = ratings.defense
                        }
                    }

                    let pitches = 0

                    while (!game.isComplete && pitches < 10000) {
                        simService.simPitch(game, rng)
                        pitches++
                    }

                    assert.ok(
                        game.isComplete,
                        `Game ${seed} did not complete.`
                    )

                    for (const halfInning of game.halfInnings) {
                        let outs = 0

                        for (const play of halfInning.plays) {
                            const before = play.runner?.result?.start
                            const after = play.runner?.result?.end

                            if (!before || !after) {
                                continue
                            }

                            const baseIds = [
                                after.first,
                                after.second,
                                after.third
                            ].filter(Boolean)

                            assert.equal(
                                new Set(baseIds).size,
                                baseIds.length,
                                `Duplicate runner in game ${seed}, play ${play.index}.`
                            )

                            outs += after.out.length

                            if (outs >= 3) {
                                continue
                            }

                            const previousRunnerIds = [
                                before.first,
                                before.second,
                                before.third
                            ].filter(Boolean)

                            const remainingRunnerIds = [
                                after.first,
                                after.second,
                                after.third,
                                ...after.scored,
                                ...after.out
                            ].filter(Boolean)

                            for (const playerId of previousRunnerIds) {
                                assert.ok(
                                    remainingRunnerIds.includes(playerId),
                                    `Runner ${playerId} disappeared in game ${seed}, play ${play.index}.\n${JSON.stringify({
                                        halfInningIndex: game.halfInnings.indexOf(halfInning),
                                        outsBefore: outs - after.out.length,
                                        outsAfter: outs,
                                        before: before,
                                        after: after,
                                        play: play
                                    }, null, 2)}`
                                )
                            }
                        }
                    }
                }
            })
        }
    })
})