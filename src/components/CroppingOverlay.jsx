import ShareIcon from "@mui/icons-material/Share";
import { styled } from "@mui/material/styles";
import { MiradorMenuButton } from "mirador";
import PropTypes from "prop-types";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Rnd } from "react-rnd";

import {
  getInitialRegion,
  getWorldPixelBounds,
  isInsideBounds,
  toCanvasRegion,
} from "./regions";
import { isSupportedViewType } from "./utils";

const StyledResizeHandle = styled("div")({
  background: "white",
  border: "2px solid gray",
  boxSizing: "border-box",
  height: "50%",
  left: "25%",
  position: "absolute",
  top: "25%",
  width: "50%",
});

const StyledRnd = styled(Rnd)({
  border: "1px dashed black",
  boxShadow: "0 0 0 9999em rgba(0, 0, 0, 0.65)",
  position: "absolute",
  zIndex: "1",
});

const StyledShareButton = styled(MiradorMenuButton, {
  shouldForwardProp: (prop) => prop !== "buttonOutside",
})(({ buttonOutside }) => ({
  backgroundColor: "rgba(255,255,255,0.8) !important",
  borderRadius: "25%",
  color: "rgba(0, 0, 0, 0.54) !important",
  left: "0",
  padding: "5px",
  top: "5px",
  ...(buttonOutside
    ? { position: "absolute", transform: "translateX(calc(-100% - 5px))" }
    : { transform: "translateX(5px)" }),
}));

/** Renders the overlay used for defining the cropping region by dragging and resizing */
const CroppingOverlay = ({
  canvasWorld,
  config,
  croppingRegion,
  resetRotation,
  setCroppingRegion,
  updateConfig,
  viewer,
  viewerConfig: { rotation = 0 },
  viewType,
  windowId,
}) => {
  const { active, dialogOpen, enabled } = config;
  const isInitialRenderOfCanvas = ["x", "y", "w", "h"].every(
    (k) => croppingRegion[k] === 0,
  );
  const { t } = useTranslation();
  /* The first tiled image signals that OpenSeadragon has laid out the canvases */
  const currentImage = viewer?.world?.getItemAt(0);
  const hasCanvases = canvasWorld?.canvases?.length > 0;
  useEffect(() => {
    /* Set initial region dependant on the visible canvases if this is the initial render for the canvas */
    if (currentImage && hasCanvases && isInitialRenderOfCanvas) {
      setCroppingRegion(getInitialRegion(viewer.viewport, canvasWorld));
    }
  }, [
    canvasWorld,
    currentImage,
    hasCanvases,
    isInitialRenderOfCanvas,
    setCroppingRegion,
    viewer,
  ]);
  if (
    !enabled ||
    !active ||
    !viewer ||
    !hasCanvases ||
    !isSupportedViewType(viewType)
  ) {
    return null;
  }
  /*
   * FIXME: at the moment the calculation of coordinates does not work with a rotated image, so we just reset the rotation
   * This is only a problem if the user can change the rotation by e.g. the mirador-image-tools plugin
   */
  if (rotation !== 0) {
    resetRotation();
  }
  const buttonId = `${windowId}-share-region`;
  return (
    <StyledRnd
      bounds="parent"
      cancel={`#${buttonId}`}
      minHeight={50}
      minWidth={50}
      onDrag={(_evt, { x, y }) => {
        const bounds = getWorldPixelBounds(viewer.viewport, canvasWorld);
        if (
          isInsideBounds(bounds, {
            ...croppingRegion,
            x,
            y,
          })
        ) {
          setCroppingRegion({ x, y });
        }
      }}
      onResize={(
        _evt,
        _dir,
        { offsetHeight: h, offsetWidth: w },
        _delta,
        { x, y },
      ) => {
        const bounds = getWorldPixelBounds(viewer.viewport, canvasWorld);
        if (isInsideBounds(bounds, { x, y, w, h })) {
          setCroppingRegion({ x, y, w, h });
        }
      }}
      position={{
        x: croppingRegion.x,
        y: croppingRegion.y,
      }}
      resizeHandleComponent={{
        bottomLeft: <StyledResizeHandle />,
        bottomRight: <StyledResizeHandle />,
        topLeft: <StyledResizeHandle />,
        topRight: <StyledResizeHandle />,
      }}
      size={{
        height: croppingRegion.h,
        width: croppingRegion.w,
      }}
    >
      <StyledShareButton
        aria-expanded={dialogOpen}
        aria-label={t("imageCropper.shareLinkToSelectedRegion")}
        id={buttonId}
        onClick={() => {
          const canvasRegion = toCanvasRegion(
            viewer.viewport,
            canvasWorld,
            croppingRegion,
          );
          if (!canvasRegion) {
            return;
          }
          setCroppingRegion(canvasRegion);
          updateConfig({
            ...config,
            dialogOpen: true,
          });
        }}
        /*
         * Put the button inside the overlay if it would be cut off by the window borders
         * (40 is the width of the button)
         */
        buttonOutside={croppingRegion.x > 40}
      >
        <ShareIcon />
      </StyledShareButton>
    </StyledRnd>
  );
};

CroppingOverlay.propTypes = {
  canvasWorld: PropTypes.shape({
    canvasAtPoint: PropTypes.func.isRequired,
    canvases: PropTypes.arrayOf(
      PropTypes.shape({
        getHeight: PropTypes.func.isRequired,
        getWidth: PropTypes.func.isRequired,
        id: PropTypes.string.isRequired,
      }),
    ).isRequired,
    canvasToWorldCoordinates: PropTypes.func.isRequired,
    worldBounds: PropTypes.func.isRequired,
  }),
  config: PropTypes.shape({
    active: PropTypes.bool.isRequired,
    dialogOpen: PropTypes.bool.isRequired,
    enabled: PropTypes.bool.isRequired,
  }).isRequired,
  croppingRegion: PropTypes.shape({
    x: PropTypes.number,
    y: PropTypes.number,
    w: PropTypes.number,
    h: PropTypes.number,
  }).isRequired,
  resetRotation: PropTypes.func.isRequired,
  setCroppingRegion: PropTypes.func.isRequired,
  updateConfig: PropTypes.func.isRequired,
  viewer: PropTypes.shape({
    viewport: PropTypes.shape({
      getCenter: PropTypes.func.isRequired,
      pixelFromPoint: PropTypes.func.isRequired,
      pointFromPixel: PropTypes.func.isRequired,
    }).isRequired,
    world: PropTypes.shape({
      getItemAt: PropTypes.func.isRequired,
    }).isRequired,
  }),
  viewerConfig: PropTypes.shape({
    rotation: PropTypes.number,
  }).isRequired,
  viewType: PropTypes.string.isRequired,
  windowId: PropTypes.string.isRequired,
};

export default CroppingOverlay;
