# Licenses and source inventory

Original project code: MIT (LICENSE). Original documentation: Creative Commons Attribution 4.0 (LICENSE-DOCS.md). The original SVG stamp drawings are part of the MIT code. Fictional names and stories are illustrative. The photographs depict real animals and do not assert the fictional stories.

Each photo is sourced from a Wikimedia Commons file page, inspected in a contact sheet, and checked against Commons file metadata for CC0, author and restrictions. See public/photos/manifest.json for original URLs, authors, license links, dates, changes, dimensions, focal points and SHA-256 checksums. Cat-08, dog-08 and dog-14 were excluded due to framing or suitability. The white cat candidate did not resolve. The 24 retained derivatives have stripped metadata. Check the source pages again before external release. No thumbnails from search results and no live PetFinder listings are used.

Frozen MobileNetV3: https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k — the upstream timm model, Apache-2.0 as displayed on the model card, revision pinned in public/model/manifest.json. ONNX derives from that checkpoint and retains its Apache terms. See public/model/LICENSE-APACHE.txt. The training data is upstream ImageNet, and the competition team did not train on it.

Fraunces and Source Sans 3 are self-hosted Latin variable font files, licensed under SIL OFL v1.1; notices in public/fonts/. React, Vite, Cloudflare Wrangler, TypeScript, Playwright and ONNX Runtime Web retain their package licenses. See package-lock.json and upstream dependency notices. Oxford-IIIT Pet is available under CC BY-SA 4.0 for commercial/research use, with original image copyright retained by original owners. Only aggregate outputs may be distributed here. Citation: Parkhi, Vedaldi, Zisserman and Jawahar, Cats and Dogs, CVPR 2012. https://www.robots.ox.ac.uk/~vgg/data/pets/

No Kaggle raw data or historic assets are shipped. Formal competition license and public sharing requirements must be reviewed by the owner before release.
