const Image = require("@11ty/eleventy-img");
const gallery = require('./src/_data/gallery.json');
const htmlnano = require("htmlnano");
const path = require("path");

module.exports = function(eleventyConfig) {

    eleventyConfig.addCollection("processedGallery", async function() {
        const filenameFormat = function (id, src, width, format) {
            const extension = path.extname(src);
            const name = path.basename(src, extension).replace(/_/g, '-'); // замена нижних подчеркиваний на дефисы
            return `${name}-${width}w.${format}`;
        };

        const items = [];
        for (const country in gallery) {
            const data = gallery[country];
            for (const image of data.images) {
                items.push({ country, image });
            }
        }

        const processedGallery = new Array(items.length);
        const concurrency = 8;
        let nextIndex = 0;

        async function worker() {
            while (nextIndex < items.length) {
                const idx = nextIndex++;
                const { country, image } = items[idx];
                const src = `src/images/${country}/${image.filename}.webp`;

                const [thumbMeta, fullMeta] = await Promise.all([
                    Image(src, {
                        widths: [12, 300, 600],
                        formats: ["webp", "jpeg"],
                        outputDir: "./dist/images/",
                        urlPath: "/stamps/images/",
                        filenameFormat
                    }),
                    Image(src, {
                        widths: [2140],
                        formats: ["webp"],
                        outputDir: "./dist/images/",
                        urlPath: "/stamps/images/",
                        filenameFormat
                    })
                ]);

                const lowestSrc = thumbMeta["jpeg"][0];
                const fullSrc = fullMeta["webp"][fullMeta["webp"].length - 1];

                // Создание srcset
                const srcsetWebp = thumbMeta["webp"].map(
                    item => `${item.url} ${item.width}w`).join(", ");

                const srcsetJpeg = thumbMeta["jpeg"].map(
                    item => `${item.url} ${item.width}w`).join(", ");

                processedGallery[idx] = {
                    ...image,
                    country: country,
                    html: `
                    <a href="${fullSrc.url}" id="${image.filename.replace(/_/g, '-')}" data-fancybox="gallery">
                        <picture>
                            <source type="image/webp" data-srcset="${srcsetWebp}" sizes="(min-width: 1024px) 1024px, 100vw">
                            <img 
                                 class="lazyload blur-up"
                                 src="${lowestSrc.url}" 
                                 data-src="${lowestSrc.url}" 
                                 sizes="(min-width: 1024px) 1024px, 100vw"
                                 data-srcset="${srcsetJpeg}" 
                                 alt="${image.alt}">
                        </picture>
                    </a>`,
                    url: fullSrc.url
                };
            }
        }

        await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));

        return processedGallery;
    });

      eleventyConfig.addNunjucksFilter('declOfNum', function(number) {
        const cases = [2, 0, 1, 1, 1, 2];
        let titles = ['марка', 'марки', 'марок'];
        return titles[(number % 100 > 4 && number % 100 < 20) ? 2 : cases[(number % 10 < 5) ? number % 10 : 5]];
      });
      
	eleventyConfig.addNunjucksFilter("sortAlpha", function(array) {
		return array.sort();
	});

	eleventyConfig.addNunjucksFilter("sortNumeric", function(array) {
		return array.sort((a, b) => a - b);
	});


	eleventyConfig.addCollection("gallery", function() {
		return gallery;
	});

	eleventyConfig.addPassthroughCopy({
		"src/public/": "/"
	});
    
      eleventyConfig.addTransform("htmlnano", async function(content, outputPath) {
    if( outputPath && outputPath.endsWith(".html") ) {
      const options = {
        collapseWhitespace: "conservative"
      };

      const result = await htmlnano.process(content, options);
      return result.html;
    }
    return content;
  });

	return {
		dir: {
			input: "src",
			output: "dist"
		}
	}

};
