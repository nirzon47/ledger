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

const CARD_CAP = 37_000 * 100; // paise

const total = (items: Recurring[]) =>
	items.reduce((sum, r) => sum + r.amount, 0);

export function AtAGlance({ month }: { month: string }) {
	const billMonth = shiftMonth(month, 1);
	const { accounts, categories } = useLists();
	const { data: current } = useSuspenseQuery(queries.summary(month));
	const { data: next } = useSuspenseQuery(queries.summary(billMonth));
	const { data: currentDue } = useSuspenseQuery(queries.due(month));
	const { data: nextDue } = useSuspenseQuery(queries.due(billMonth));

	const isCard = (id: number | null) =>
		accounts.some((a) => a.id === id && a.kind === "card");
	const isSavings = (r: Recurring) =>
		categories.some((c) => c.id === r.category_id && c.savings);
	const cardSpends = (s: Summary) =>
		s.accounts
			.filter((a) => isCard(a.id))
			.reduce((sum, a) => sum + a.actual, 0);

	const due = currentDue.filter((r) => r.type === "expense");
	const income =
		current.income + total(currentDue.filter((r) => r.type === "income"));
	const bills =
		cardSpends(current) + total(due.filter((r) => isCard(r.account_id)));
	const saved =
		current.categories
			.filter((c) => c.savings)
			.reduce((sum, c) => sum + c.actual, 0) + total(due.filter(isSavings));
	const out = current.expenses + total(due);
	const bank = out - bills - saved;

	const spent = cardSpends(next);
	const upcoming = total(
		nextDue.filter((r) => r.type === "expense" && isCard(r.account_id)),
	);
	const free = CARD_CAP - spent - upcoming;
	const daysLeft = daysInMonth(month) - Number(today().slice(8, 10)) + 1;
	const daily = Math.round(free / daysLeft / 100) * 100;
	const share = Math.min(Math.max(spent / CARD_CAP, 0), 1);

	return (
		<Card>
			<CardHeader>
				<CardTitle>At a glance</CardTitle>
			</CardHeader>
			<CardContent className="grid gap-6 text-sm tabular-nums lg:grid-cols-2">
				<section className="space-y-2">
					<CardDescription>{monthLabel(month)}</CardDescription>
					<dl className="space-y-1">
						<Row label="Income" value={income} />
						<Row label="Card bills" value={-bills} />
						<Row label="Savings" value={-saved} />
						{bank !== 0 && <Row label="Bank spends" value={-bank} />}
						<div className="border-t pt-1 font-medium">
							<Row
								label="Left to spend from the bank"
								value={income - out}
								strong
							/>
						</div>
					</dl>
				</section>
				<section className="space-y-2">
					<CardDescription>
						Card spends so far · paid in {monthLabel(billMonth)}
					</CardDescription>
					<p className="flex items-baseline justify-between gap-3">
						<span>
							<span className="text-2xl font-semibold">
								{formatMoney(spent)}
							</span>
							<span className="text-muted-foreground">
								{" "}
								of {formatMoney(CARD_CAP)}
							</span>
						</span>
						<span className="shrink-0 text-xs text-muted-foreground">
							{daysLeft} {daysLeft === 1 ? "day" : "days"} left
						</span>
					</p>
					<div className="h-2 overflow-hidden rounded-full bg-chart-2/20">
						<div
							className={cn(
								"h-full",
								free < 0 ? "bg-destructive" : "bg-chart-2",
							)}
							style={{ width: `${share * 100}%` }}
						/>
					</div>
					<p className={cn(free < 0 && "text-destructive")}>
						{free < 0
							? `Over your cap by ${formatMoney(-free)}`
							: `About ${formatMoney(daily)} a day to stay within it`}
					</p>
					{upcoming > 0 && (
						<p className="text-xs text-muted-foreground">
							Includes {formatMoney(upcoming)} of subscriptions still to come
						</p>
					)}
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
