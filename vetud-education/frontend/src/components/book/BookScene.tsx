import Box from "@mui/material/Box"
import Image from "next/image"
import { BOOK } from "./book"
import BookCoverButton, { SCENE_BUTTON } from "./BookCoverButton"
import BookCoverZoom from "./BookCoverZoom"

export default function BookScene({ priority = false }: { priority?: boolean }) {
  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        aspectRatio: "10 / 9",
        bgcolor: "brand.teal850",
        "@media (max-width:759px)": { aspectRatio: "3 / 2" },
      }}
    >
      <Image
        src={BOOK.scene.preview}
        alt={BOOK.title}
        fill
        sizes="(max-width: 759px) 100vw, (min-width: 1200px) 560px, (min-width: 900px) 48vw, 560px"
        preload={priority}
        style={{ objectFit: "cover", objectPosition: "center" }}
      />
      <BookCoverZoom />
      {/* The photo fills the height and is cropped at the sides, so this box matches the whole photo, centered. */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: "50%",
          height: "100%",
          aspectRatio: `${BOOK.scene.width} / ${BOOK.scene.height}`,
          transform: "translateX(-50%)",
          pointerEvents: "none",
          "& > *": { pointerEvents: "auto" },
        }}
      >
        <BookCoverButton area={SCENE_BUTTON} action="submit" />
      </Box>
    </Box>
  )
}
