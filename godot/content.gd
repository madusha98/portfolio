extends RefCounted
## Turns the /api/portfolio payload into BBCode for the panel, plus the garden's own words
## (welcome, omikuji fortunes, credits). Link metas: "go:<id>" and "photo:<n>" stay in game,
## "/..." opens a page on the site, anything else is a URL.

const MUTED := "#7a6e60"
const ACCENT := "#c8432b"
const GOOD := "#2e4a6b"
const CHIP := "#e6d5ad"
const MONTHS := ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const SOCIALS := {github = "GitHub", linkedin = "LinkedIn", twitter = "X", instagram = "Instagram"}
const PROJECT_LINKS := {demo = "Live demo", github = "Source code", case_study = "Case study"}
const SKILL_GROUPS := {architecture = "Architecture", frontend = "Frontend & Mobile", backend = "Backend", devops = "DevOps & Cloud", ai = "AI"}
# Omikuji: blessing, then the fortune.
const FORTUNES := [
	["Great blessing", "Your build passes on the first try. Your tests were already green. Treasure this day."],
	["Great blessing", "A stranger reads your README and understands it. Word of your clear writing travels far."],
	["Blessing", "The bug you have chased for days lives in a config file. Look there before lunch."],
	["Blessing", "A pull request you dreaded is approved without comment. Accept it with grace."],
	["Middle blessing", "Rename the variable. You will thank yourself in the spring."],
	["Middle blessing", "The meeting could have been a message. Suggest it gently, and it shall be."],
	["Small blessing", "Your cache is warm and your coffee is not. Balance is restored by tea."],
	["Small blessing", "Delete one dependency today. The garden grows lighter."],
	["Future blessing", "The refactor you postpone will postpone you. Begin with one file."],
	["Future blessing", "An old commit message will one day explain everything. Write the next one kindly."],
	["Curse", "Friday deploy detected. Tie this paper to the rack and let the wind take it."],
	["Curse", "It works on your machine. Only on your machine. Tie this fortune to the rack and try again."],
]
const CREDITS := [
	["Torii Gate", "Hattie Stroud", "CC-BY 3.0", "https://poly.pizza/m/07__lYTDdEH"],
	["Japanese Stone Lamp", "Flopsi", "CC-BY 3.0", "https://poly.pizza/m/5gZfOZIW92k"],
	["Toro", "Matt Newell", "CC-BY 3.0", "https://poly.pizza/m/0SguM8o_PMc"],
	["Red lantern", "Sophie Kim", "CC-BY 3.0", "https://poly.pizza/m/7PZhxLFiGc2"],
	["Pagoda", "Poly by Google", "CC-BY 3.0", "https://poly.pizza/m/1zS7ucaAd4J"],
	["Pagoda (pavilion)", "Poly by Google", "CC-BY 3.0", "https://poly.pizza/m/eHOI2VgW1ol"],
	["Bonsai", "Zsky", "CC-BY 3.0", "https://poly.pizza/m/f7SPcHbOxQ"],
	["Bonsai", "Don Carson", "CC-BY 3.0", "https://poly.pizza/m/44XK5UHTd4Q"],
	["Bonsai", "Poly by Google", "CC-BY 3.0", "https://poly.pizza/m/1BtyNc_gX5a"],
	["Tree (sakura)", "konta johanna", "CC-BY 3.0", "https://poly.pizza/m/bk19zLgwVAW"],
	["Mount Fuji", "sugamo", "CC-BY 3.0", "https://poly.pizza/m/2sPka6T7BqR"],
	["Japanese White Fox", "Aimi Sekiguchi", "CC-BY 3.0", "https://poly.pizza/m/6GBcyh7RSuB"],
	["Cat", "Poly by Google", "CC-BY 3.0", "https://poly.pizza/m/6dM1J6f6pm9"],
	["Cat loaf", "Hiroyuki Kajiwara", "CC-BY 3.0", "https://poly.pizza/m/5qGO_C5GvAB"],
	["Character, koi, bamboo, bridge, bell, rocks, pines, lily pad, shoji", "Quaternius", "CC0", "https://quaternius.com"],
]


static func esc(s) -> String:
	return str(s).replace("[", "[lb]")


static func link(text: String, meta: String) -> String:
	return "[url=%s][color=%s]%s[/color][/url]" % [meta, ACCENT, text]


static func muted(s: String) -> String:
	return "[color=%s]%s[/color]" % [MUTED, s]


static func heading(s: String) -> String:
	return "[font_size=21][b]%s[/b][/font_size]\n" % s


static func month(date) -> String:
	if date == null or str(date) == "":
		return "Present"
	var parts := str(date).split("-")
	return parts[0] if parts.size() < 2 else "%s %s" % [MONTHS[int(parts[1]) - 1], parts[0]]


static func chips(items: Array) -> String:
	var out := PackedStringArray()
	for s in items: # non-breaking spaces keep each chip on one line
		out.append("[bgcolor=%s] %s [/bgcolor]" % [CHIP, esc(s).replace(" ", String.chr(0xA0))])
	return "  ".join(out)


static func join(items: Array, sep := "   ") -> String:
	return sep.join(PackedStringArray(items))


static func welcome(data, touch: bool) -> String:
	var t := ""
	if data:
		var p: Dictionary = data.cv.personal
		t += heading("Welcome to %s's garden" % esc(str(p.name).get_slice(" ", 0)))
		t += "I'm %s, %s. %s.\n\n" % [esc(p.name), esc(p.title), esc(str(p.tagline).trim_suffix("."))]
	else:
		t += heading("Welcome to the garden")
	t += "Every corner of this garden holds part of my story:\n[ul]"
	t += "[b]Tea house[/b] — who I am\n"
	t += "[b]Lantern path[/b] (north) — one stone lantern for each team I've worked with. Read one to light it\n"
	t += "[b]Ema wall[/b] — projects, one wooden plaque each\n"
	t += "[b]Bonsai shelf[/b] — skills, shaped over the years\n"
	t += "[b]Scroll pavilion[/b] — writing\n"
	t += "[b]Moon bridge[/b] — photographs\n"
	t += "[b]Temple bell[/b] — ring it to get in touch[/ul]\n"
	t += "And some things just for the garden: rake the gravel, feed the koi, draw a fortune at the fox shrine, sit on the cushion and breathe, find the cat, wait for night, take a photograph. Each one earns a seal in your [b]goshuin stamp book[/b].\n\n"
	if touch:
		t += muted("Tap to walk, or hold and drag. Tap a place to visit it.")
	else:
		t += muted("Walk with WASD / arrow keys or click. E to interact, B for the stamp book, N for night, P for a photo, Esc to close.")
	return t + "\n\nIn a hurry? " + link("Read the classic site", "/") + "   " + link("Model credits", "go:credits")


static func loading(failed: bool) -> String:
	if failed:
		return "The garden's archives can't be reached right now. " + link("Read the classic site instead", "/")
	return "[i]Unrolling the scrolls...[/i]"


static func about(cv: Dictionary) -> String:
	var p: Dictionary = cv.personal
	var t := heading(esc(p.name)) + muted("%s · %s" % [esc(p.title), esc(p.location)]) + "\n\n" + esc(p.bio) + "\n\n"
	t += "[b]Education[/b]\n"
	for e in cv.education:
		t += "%s, %s %s%s\n" % [esc(e.degree), esc(e.institution), muted("(%s – %s)" % [month(e.startDate), month(e.endDate)]), " — Distinction" if e.get("distinction") else ""]
	t += "\n[b]Languages[/b]  " + esc(join(cv.languages, ", ")) + "\n"
	if cv.get("certificates"):
		t += "[b]Certificates[/b]  " + esc(join(cv.certificates, ", ")) + "\n"
	return t + "\n" + socials(p)


static func socials(p: Dictionary) -> String:
	var out := []
	for k in SOCIALS:
		if p.socials.get(k, ""):
			out.append(link(SOCIALS[k], p.socials[k]))
	return join(out)


## Consecutive stints at one company share a lantern, oldest first so the path reads west to east.
static func career_groups(experience: Array) -> Array:
	var groups := []
	for e in experience: # newest first, as in cv.json
		if groups.is_empty() or groups[-1].company != e.company:
			groups.append({company = e.company, roles = []})
		groups[-1].roles.append(e)
	groups.reverse()
	for g in groups:
		var last: Dictionary = g.roles[0]
		g.years = "%s – %s" % [str(g.roles[-1].startDate).left(4), "now" if last.current else str(last.endDate).left(4)]
	return groups


static func career(g: Dictionary, index: int, total: int) -> String:
	var t := heading(esc(g.company)) + muted("Lantern %d of %d · %s" % [index + 1, total, g.years]) + "\n\n"
	for r in g.roles:
		t += "[b]%s[/b]\n" % esc(r.position)
		t += muted("%s – %s · %s" % [month(r.startDate), month(r.endDate), esc(r.location)]) + "\n"
		t += esc(r.description) + "\n"
		if r.achievements:
			t += "[ul]%s[/ul]\n" % esc(join(r.achievements, "\n"))
		t += chips(r.technologies) + "\n\n"
	return t


static func projects(list: Array) -> String:
	var sorted := list.duplicate()
	sorted.sort_custom(func(a, b): return a.get("order", 99) < b.get("order", 99))
	var t := muted("Visitors hang wooden ema plaques with their wishes. These are wishes that came true. Pick one for the whole story.") + "\n\n"
	for p in sorted:
		t += link("[b]%s[/b]" % esc(p.title), "go:quest:" + p.slug) + "\n"
		t += esc(p.tagline) + "\n" + muted("%s · %s" % [esc(p.year), esc(p.category)]) + "\n\n"
	return t


static func project(p: Dictionary) -> String:
	var t := heading(esc(p.title)) + "[i]%s[/i]\n" % esc(p.tagline) + muted("%s · %s" % [esc(p.year), esc(p.category)]) + "\n\n"
	t += esc(p.description) + "\n\n"
	for k in ["challenge", "solution", "impact"]:
		if p.get(k, ""):
			t += "[b]%s[/b]\n%s\n\n" % [k.capitalize(), esc(p[k])]
	t += chips(p.technologies) + "\n\n"
	var links := [link("Full write-up", "/projects/" + p.slug)]
	for k in PROJECT_LINKS:
		if p.links.get(k, ""):
			links.append(link(PROJECT_LINKS[k], p.links[k]))
	return t + join(links) + "\n\n" + link("< Back to the ema wall", "go:projects")


static func skills(groups: Dictionary) -> String:
	var t := muted("Each bonsai is a family of skills, wired and pruned over many seasons.") + "\n\n"
	for k in groups:
		t += "[b]%s[/b]\n%s\n\n" % [SKILL_GROUPS.get(k, k.capitalize()), chips(groups[k])]
	return t


static func blog(posts: Array) -> String:
	var t := muted("Scrolls on engineering, AI and the things I'm building.") + "\n\n"
	if posts.is_empty():
		t += "The scrolls are blank for now.\n\n"
	for p in posts:
		t += link("[b]%s[/b]" % esc(p.title), "/blog/" + p.slug) + "\n"
		t += muted("%s · %d min read" % [month(p.date), int(p.readingTime)]) + "\n"
		t += esc(p.excerpt) + "\n\n"
	return t + link("All posts", "/blog")


static func contact(p: Dictionary) -> String:
	var t := "[i]The bell's note carries over the wall.[/i] If it reached you, let's talk: a project, a role, or just hello.\n\n"
	t += "[b]Email[/b]  " + link(esc(p.email), "mailto:" + p.email) + "\n"
	if p.get("phone"):
		t += "[b]Phone[/b]  " + link(esc(p.phone), "tel:" + str(p.phone).replace(" ", "")) + "\n"
	t += "[b]Based in[/b]  " + esc(p.location) + "\n\n"
	return t + socials(p)


static func photo(p: Dictionary, i: int, n: int, loaded: bool) -> String:
	var t := "" if loaded else "[i]Developing photograph...[/i]\n"
	if p.get("caption"):
		t += "\n" + esc(p.caption)
	var details := []
	for k in ["camera", "settings"]:
		if p.get(k):
			details.append(esc(p[k]))
	details.append(month(p.date))
	t += "\n" + muted(join(details, " · ")) + "\n\n"
	t += "%s    %d / %d    %s\n\n" % [link("< Prev", "photo:%d" % (i - 1)), i + 1, n, link("Next >", "photo:%d" % (i + 1))]
	return t + link("The full gallery", "/photography")


static func no_photos() -> String:
	return "The light on the water is too dim for photographs just now. " + link("See the gallery on the site", "/photography")


static func omikuji(fortune: Array) -> String:
	var t := muted("You shake the hexagonal box and a numbered stick falls out. The fox watches.") + "\n\n"
	t += heading(fortune[0]) + "[i]%s[/i]\n\n" % fortune[1]
	t += muted("Draw again any time.")
	return t


static func meditated() -> String:
	return heading("Three slow breaths") + "The gravel holds still, the koi keep circling, and the garden goes on without hurry. Thank you for sitting a while."


static func book_intro(done: int, total: int) -> String:
	return muted("Pilgrims collect a seal at every temple they visit. %d of %d collected." % [done, total]) + "\n"


static func done(p: Dictionary) -> String:
	return heading("Your stamp book is full") + "You've seen every corner of the garden. Thank you for staying so long.\n\nIf you'd like to build something together, " + link("send me a letter", "mailto:" + p.email) + ".\n\n" + link("Back to the classic site", "/")


static func credits() -> String:
	var t := muted("Models are from Poly Pizza, re-coloured as woodblock prints. Everything else, sound included, is generated in code.") + "\n\n"
	for c in CREDITS:
		t += "%s by %s · %s\n" % [link(esc(c[0]), c[3]), esc(c[1]), c[2]]
	return t
