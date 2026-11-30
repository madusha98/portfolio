// Diagrams for the "Sri Lanka Tourism: Stop Blaming Tourists" post. HTML rather
// than SVG so they follow the theme tokens, reflow on mobile and stay readable
// to screen readers.

import type { ReactNode } from "react";

function Diagram({ label, caption, children }: { label: string; caption: string; children: ReactNode }) {
	return (
		<figure className="not-prose my-8 border border-border bg-card p-5 font-mono text-sm">
			<p className="mb-5 text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
			{children}
			<figcaption className="mt-5 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
				{caption}
			</figcaption>
		</figure>
	);
}

const RATES = [
	{ hotel: "5 star", usd: 100 },
	{ hotel: "4 star", usd: 75 },
	{ hotel: "3 star", usd: 50 },
];

export function RateFloor() {
	return (
		<Diagram
			label="Colombo minimum room rates, October 2023"
			caption="Minimum rates per room for Colombo city hotels. Challenged in court and suspended in 2024, then debated again."
		>
			<dl className="space-y-3">
				{RATES.map(({ hotel, usd }) => (
					<div key={hotel} className="grid grid-cols-[4.5rem_1fr_4rem] items-center gap-3">
						<dt className="text-muted-foreground">{hotel}</dt>
						<div className="h-2" aria-hidden>
							<div className="h-full rounded-r bg-accent" style={{ width: `${usd}%` }} />
						</div>
						<dd className="text-right text-foreground">US${usd}</dd>
					</div>
				))}
			</dl>
		</Diagram>
	);
}

const FLOWS = [
	{
		who: "Registered business",
		steps: ["Licence & taxes", "Local wages & suppliers"],
		lands: "Stays in Sri Lanka",
		local: true,
	},
	{
		who: "Unregistered, run on a tourist visa",
		steps: ["No licence, no taxes", "~30% cost advantage"],
		lands: "Paid into accounts abroad",
		local: false,
	},
];

export function MoneyFlow() {
	return (
		<Diagram
			label="Where a tourist's money goes"
			caption="The cost advantage is the estimate of a former head of the Sri Lanka Tourism Development Authority. The rule-follower gets undercut."
		>
			<div className="space-y-4">
				{FLOWS.map(({ who, steps, lands, local }) => (
					<div key={who} className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
						<div className="border border-border px-3 py-2 text-foreground sm:w-44 sm:shrink-0">{who}</div>
						{steps.map((step) => (
							<div key={step} className="flex items-center gap-2 text-muted-foreground sm:flex-1">
								<span aria-hidden className="text-muted-foreground">→</span>
								<span>{step}</span>
							</div>
						))}
						<div
							className={
								local
									? "border border-accent px-3 py-2 text-foreground sm:w-40 sm:shrink-0"
									: "border border-dashed border-border px-3 py-2 text-muted-foreground sm:w-40 sm:shrink-0"
							}
						>
							{lands}
						</div>
					</div>
				))}
			</div>
		</Diagram>
	);
}

const APP = ["Plans the itinerary", "Books the ride", "Shows the fare upfront", "Finds the hotel"];
const PERSON = [
	"Knows where the leopard crossed this morning",
	"Tells the history behind the temple",
	"Takes you to the tea estate and the village kitchen",
	"Is honest, reliable and easy to book",
];

export function AppVsGuide() {
	return (
		<Diagram
			label="What tourists will pay for"
			caption="Competing with the app on what it already does well is a losing fight. Win on what it can't do."
		>
			<div className="grid gap-5 sm:grid-cols-2">
				<div>
					<p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">$ app --does</p>
					<ul className="space-y-1.5 text-muted-foreground">
						{APP.map((item) => (
							<li key={item}>
								<span aria-hidden>· </span>
								{item}
							</li>
						))}
					</ul>
				</div>
				<div className="sm:border-l sm:border-border sm:pl-5">
					<p className="mb-2 text-xs uppercase tracking-widest text-accent">$ you --only</p>
					<ul className="space-y-1.5 text-foreground">
						{PERSON.map((item) => (
							<li key={item}>
								<span aria-hidden className="text-accent">+ </span>
								{item}
							</li>
						))}
					</ul>
				</div>
			</div>
		</Diagram>
	);
}
