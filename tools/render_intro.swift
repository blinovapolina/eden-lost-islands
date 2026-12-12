import AppKit

let args = CommandLine.arguments
let root = URL(fileURLWithPath: args[1])
let width = 768, height = 432, fps = 24
func picture(_ path: String) -> CGImage {
    let image = NSImage(contentsOf: root.appendingPathComponent(path))!
    return image.cgImage(forProposedRect: nil, context: nil, hints: nil)!
}
let sky = picture("docs/design/world-art.jpg")
let spirit = picture("assets/sprites/spirit_se_0.png")
let frog = picture("assets/sprites/frog_0.png")
let journal = picture("assets/sprites/icon_journal.png")
let portal = picture("assets/sprites/portal.png")
let colorSpace = CGColorSpaceCreateDeviceRGB()
func colored(_ context: CGContext, _ rect: CGRect, _ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ alpha: CGFloat) {
    context.setFillColor(red:r, green:g, blue:b, alpha:alpha)
    context.fill(rect)
}
func glow(_ context: CGContext, _ point: CGPoint, _ radius: CGFloat, _ alpha: CGFloat) {
    let gradient = CGGradient(colorsSpace: colorSpace, colors: [
        CGColor(red: 1, green: 0.88, blue: 0.52, alpha: alpha),
        CGColor(red: 1, green: 0.79, blue: 0.27, alpha: 0)
    ] as CFArray, locations: [0,1])!
    context.drawRadialGradient(gradient, startCenter: point, startRadius: 0, endCenter: point, endRadius: radius, options: [])
}
func paint(_ context: CGContext, _ image: CGImage, _ x: CGFloat, _ y: CGFloat, _ side: CGFloat) {
    context.draw(image, in: CGRect(x:x,y:y,width:side,height:side))
}
for frame in 0..<(12*fps) {
    let seconds = Double(frame)/Double(fps)
    let cut = min(3,frame/(3*fps))
    let phase = (seconds-Double(cut)*3)/3
    let ctx = CGContext(data:nil,width:width,height:height,bitsPerComponent:8,bytesPerRow:width*4,
                        space:colorSpace,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    let viewport = CGRect(x:0,y:0,width:width,height:height)
    let crop: CGFloat = [1.01,1.30,1.48,1.03][cut]+phase*0.075
    let shift: CGFloat = [0,-65,36,0][cut]
    ctx.interpolationQuality = .high
    ctx.draw(sky, in:CGRect(x:CGFloat(width)*(1-crop)/2+shift,y:CGFloat(height)*(1-crop)/2,width:CGFloat(width)*crop,height:CGFloat(height)*crop))
    if cut == 0 { colored(ctx, viewport, 0.09,0.12,0.21,0.45-phase*0.12) }
    if cut == 1 {
        colored(ctx, viewport, 0.06,0.08,0.12,0.52)
        glow(ctx,CGPoint(x:383,y:220),152,0.46)
        ctx.interpolationQuality = .none
        paint(ctx,journal,306,155+sin(phase*Double.pi)*13,154)
        paint(ctx,spirit,214,106,108)
    }
    if cut == 2 {
        glow(ctx,CGPoint(x:454,y:175),112,0.38)
        ctx.interpolationQuality = .none
        paint(ctx,frog,421,127+sin(phase*Double.pi)*16,66)
    }
    if cut == 3 {
        glow(ctx,CGPoint(x:565,y:251),120,0.41)
        ctx.interpolationQuality = .none
        paint(ctx,portal,514,192,103)
    }
    for i in 0..<18 {
        let x = Double((i*97)%width)+sin(seconds+Double(i))*21
        let y = Double((i*53)%height)+seconds*3
        glow(ctx,CGPoint(x:x,y:y),4+Double(i%3),0.38)
    }
    let veil = max(0, 1-phase*8)*0.86 + max(0, (phase-0.88)*8)*0.62
    colored(ctx, viewport, 0.06,0.10,0.13,veil)
    let image = NSBitmapImageRep(cgImage:ctx.makeImage()!)
    let jpeg = image.representation(using:.jpeg,properties:[.compressionFactor:0.88])!
    FileHandle.standardOutput.write(jpeg)
}
