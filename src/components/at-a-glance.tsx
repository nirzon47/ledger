import { useSuspenseQuery } from "@tanstack/react-query";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { Recurring, Summary } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { daysInMonth, monthLabel, shiftMonth, today } from "@/lib/month";
import { queries, useLists } from "@/lib/queries";
import { cn } from "@/lib/utils";

const total = (items: Recurring[]) =>
	items.reduce((sum, r) => sum + r.amount, 0);

export function AtAGlance({ month }: { month: string }) {
	const now = shiftMonth(month, -1);
	const { accounts, categories } = useLists();
	const { data: next } = useSuspenseQuery(queries.summary(month));
	const { data: current } = useSuspenseQuery(queries.summary(now));
	const { data: nextDue } = useSuspenseQuery(queries.due(month));
	const { data: currentDue } = useSuspenseQuery(queries.due(now));
	const { data: recurring } = useSuspenseQuery(queries.recurring);

	const isCard = (id: number | null) =>
		accounts.some((a) => a.id === id && a.kind === "card");
	const isSavings = (r: Recurring) =>
		categories.some((c) => c.id === r.category_id && c.savings);
	const cardSpends = (s: Summary) =>
		s.accounts
			.filter((a) => isCard(a.id))
			.reduce((sum, a) => sum + a.actual, 0);
	const expenses = (items: Recurring[]) =>
		items.filter((r) => r.type === "expense");
	const income = (items: Recurring[]) =>
		items.filter((r) => r.type === "income");

	const salary = total(income(recurring));
	const limit =
		salary - total(expenses(recurring).filter((r) => !isCard(r.account_id)));
	const spent = cardSpends(next);
	const upcoming = total(expenses(nextDue).filter((r) => isCard(r.account_id)));
	const free = limit - spent - upcoming;
	const daysLeft = daysInMonth(now) - Number(today().slice(8, 10)) + 1;
	const daily = Math.round(free / daysLeft / 100) * 100;

	const due = expenses(currentDue);
	const received = current.income + total(income(currentDue));
	const bills =
		cardSpends(current) + total(due.filter((r) => isCard(r.account_id)));
	const saved =
		current.categories
			.filter((c) => c.savings)
			.reduce((sum, c) => sum + c.actual, 0) + total(due.filter(isSavings));
	const out = current.expenses + total(due);
	const bank = out - bills - saved;
	const left = received - out;

	return (
		<Card>
			<CardHeader>
				<CardTitle>At a glance</CardTitle>
			</CardHeader>
			<CardContent className="grid gap-6 text-sm tabular-nums lg:grid-cols-2">
				<section className="space-y-2">
					<CardDescription>
						Card spends · paid in {monthLabel(month)}
					</CardDescription>
					<p className="flex items-baseline justify-between gap-3">
						<span>
							<span className="text-2xl font-semibold">
								{formatMoney(spent)}
							</span>
							{salary > 0 && (
								<span className="text-muted-foreground">
									{" "}
									of {formatMoney(limit)}
								</span>
							)}
						</span>
						<span className="shrink-0 text-xs text-muted-foreground">
							{daysLeft} {daysLeft === 1 ? "day" : "days"} left
						</span>
					</p>
					{salary > 0 ? (
						<>
							<div className="h-2 overflow-hidden rounded-full bg-chart-2/20">
								<div
									className={cn(
										"h-full",
										free < 0 ? "bg-destructive" : "bg-chart-2",
									)}
									style={{
										width: `${limit > 0 ? Math.min(Math.max(spent / limit, 0), 1) * 100 : 100}%`,
									}}
								/>
							</div>
							<p className={cn(free < 0 && "text-destructive")}>
								{free < 0
									? `Over your limit by ${formatMoney(-free)}`
									: `About ${formatMoney(daily)} a day to stay within it`}
							</p>
							{upcoming > 0 && (
								<p className="text-xs text-muted-foreground">
									Includes {formatMoney(upcoming)} of subscriptions still to
									come
								</p>
							)}
						</>
					) : (
						<p className="text-xs text-muted-foreground">
							Add your salary under Recurring in Settings to see a limit.
						</p>
					)}
				</section>
				<section className="space-y-2">
					<CardDescription>{monthLabel(now)} · after payday</CardDescription>
					<dl className="space-y-1">
						<Row label="Income" value={received} />
						<Row label="Card bills" value={-bills} />
						<Row label="Savings" value={-saved} />
						{bank !== 0 && <Row label="Bank spends" value={-bank} />}
						<div className="border-t pt-1 font-medium">
							<Row label="Left to spend from the bank" value={left} strong />
						</div>
					</dl>
				</section>
			</CardContent>
		</Card>
	);
}

type RowProps = { label: string; value: number; strong?: boolean };

function Row({ label, value, strong }: RowProps) {
	return (
		<div className="flex justify-between gap-3">
			<dt className={cn(!strong && "text-muted-foreground")}>{label}</dt>
			<dd className={cn(strong && value < 0 && "text-destructive")}>
				{formatMoney(value)}
			</dd>
		</div>
	);
}
