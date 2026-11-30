import { fetchAllPhotos } from "@/lib/cloudinary";

// Photo feed for the Godot town's studio. Refreshes hourly, like /photography.
export const revalidate = 3600;

export async function GET() {
	const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
	const photos = (await fetchAllPhotos())
		.flatMap((group) => group.images)
		.slice(0, 60)
		.map((image) => ({
			// Godot decodes the image itself, so ask Cloudinary for a sized JPEG.
			url: `https://res.cloudinary.com/${cloud}/image/upload/c_limit,w_900,h_600,f_jpg,q_auto/${image.publicId}`,
			caption: image.caption ?? "",
			camera: image.camera ?? "",
			settings: image.settings ?? "",
			date: image.dateTaken,
		}));

	return Response.json(photos);
}
