// Use the rider's calendar date, independent of time zone offset and DST.
// 4001 is coprime to 9996 and advances one biome per day.
export function dailySeed(date = new Date()) {
	const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
	return 1 + ((((day * 4001) % 9996) + 9996) % 9996);
}

export const dailyGoal = 40;

export function dailyResult(seconds: number) {
	// Match the hundredths on the finish clock.
	const remaining = dailyGoal * 100 - Math.round(seconds * 100);
	return remaining >= 0 ? "Daily goal met" : `${(remaining / -100).toFixed(2)} s over goal`;
}
