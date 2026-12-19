# Theme media

The photographs in `../media`, `../photos` and `store-data/images` come from 12 Unsplash photographs
listed with their photographers in `store-data/photos.json` (Unsplash License: free to use and modify,
attribution not required).

- They show watches by other makers. The makers' names and logos on the dials were removed, and the
  photographs are used as illustrations, not as photographs of the items sold.
- Each square in `../photos` has a depth map (`<id>-depth.png`) drawn for the 3D stage.
- Everything is rebuilt by `tools/studio/retouch.py`, `tools/studio/build_photo_media.py` and
  `tools/studio/build_catalog.py`.
- The unretouched originals are not included because they show the makers' logos. To rerun the pipeline,
  download them again from the links in `store-data/photos.json` with `?w=3600&q=90&fm=jpg&fit=max` into
  `store-data/photos-src/hi/` (and the 1800 px versions into `store-data/photos-src/` to rebuild `sq/`).
