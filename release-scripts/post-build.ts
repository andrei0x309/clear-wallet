import { foxyfyManifest } from './utils/firefoxify'


const main = async () => {
 
    const isFirefox = process.argv[2] === 'firefox';


    const CONTENT_BUILD_PATH = 'src/extension/content.js'
    const METAMASK_INJECT_PATH = 'src/extension/inject.js'
    // Allows log in for accounts that were made with third-party clients
    const FARCASTER_FETCH_PATCH = 'src/extension/farcaster/fetch-patch.js'
    const fs = (await import('fs')).default
    const path = (await import('path')).default
    const pkg = JSON.parse(fs.readFileSync('dist/manifest.json').toString());
    pkg.content_scripts[0].js[0] = CONTENT_BUILD_PATH
    pkg.content_scripts[1].js[0] = METAMASK_INJECT_PATH
    fs.writeFileSync('dist/manifest.json', JSON.stringify(pkg, null, 2))
    fs.writeFileSync('dist/'+ CONTENT_BUILD_PATH, fs.readFileSync(CONTENT_BUILD_PATH).toString())
    fs.writeFileSync('dist/'+ METAMASK_INJECT_PATH, fs.readFileSync(METAMASK_INJECT_PATH).toString())
    fs.mkdirSync(path.dirname('dist/' + FARCASTER_FETCH_PATCH), { recursive: true });
    fs.writeFileSync('dist/'+ FARCASTER_FETCH_PATCH, fs.readFileSync(FARCASTER_FETCH_PATCH).toString())

    const directory = 'dist/assets/';
    fs.readdir(directory, (err, files) => {
        files.forEach(file => {
          if(file.startsWith('content'))
                fs.unlinkSync( path.resolve(directory + file)) 
        });
    });

    foxyfyManifest(isFirefox);

    console.log('Post build executed');

}

await main()