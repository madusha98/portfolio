import cv from "@/data/cv.json";
import projects from "@/data/projects.json";
import { getAllPosts } from "@/lib/blog";

// Content feed for the Godot town at /play. Static like the pages it mirrors: rebuilt on deploy.
export const dynamic = "force-static";

export function GET() {
	const posts = getAllPosts().map(({ slug, title, date, excerpt, tags, readingTime, content }) => ({
		slug,
		title,
		date,
		excerpt,
		tags,
		readingTime,
		content,
	}));

	return Response.json({ cv, projects, posts });
}
