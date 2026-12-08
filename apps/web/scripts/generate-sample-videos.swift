// Generates the synthetic sample videos used by the Phase 1A.5 course prototype.
//
// Every frame, caption and sound is made here from scratch: no footage, voice, music or lesson
// content is recorded or downloaded, and no exam board is named. Each frame carries a
// "Synthetic sample" band, then the elapsed time and a progress line just under it (clear of the
// player's controls and captions at the bottom), so seeking and resume are easy to check by eye. The audio track is a short chime at each step (no voice), so the volume and
// mute controls have something to act on. Captions hold the planned narration and say so.
//
// Usage (from the repository root, macOS with the Swift toolchain; uses AVFoundation only):
//   swift apps/web/scripts/generate-sample-videos.swift
// Output: apps/web/public/samples/video/{name}.mp4 (H.264 + AAC, fast start), {name}.jpg (poster)
// and {name}.vtt (captions).

import AVFoundation
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let width = 960
let height = 540
let fps: Int32 = 24
let sampleRate = 44_100

struct Scene {
  let start: Double
  let end: Double
  let kicker: String
  let title: String
  let lines: [String]
  let caption: String
}

struct Clip {
  let name: String
  let duration: Double
  let scenes: [Scene]
}

let disclosure =
  "Synthetic sample video. Captions show planned narration; the clip has no voice, only a chime at each step."

let clips: [Clip] = [
  Clip(
    name: "course-demo", duration: 30,
    scenes: [
      Scene(start: 0, end: 5, kicker: "Sample course demo", title: "How this sample course is laid out",
            lines: ["Short lessons, worked questions and practice."], caption: disclosure),
      Scene(start: 5, end: 12, kicker: "Step 1", title: "Watch a short lesson",
            lines: ["Each lesson covers one topic", "or one exam question."],
            caption: "Each lesson covers one topic or one exam question."),
      Scene(start: 12, end: 19, kicker: "Step 2", title: "Try the question yourself",
            lines: ["Pause the video and write your answer", "before you watch the method."],
            caption: "Pause the video and write your own answer before you watch the method."),
      Scene(start: 19, end: 26, kicker: "Step 3", title: "Check your method",
            lines: ["Compare each step with the worked answer", "and note where marks could be lost."],
            caption: "Compare each step with the worked answer, and note where marks could be lost."),
      Scene(start: 26, end: 30, kicker: "End of sample", title: "Synthetic sample video",
            lines: ["Made for design review. Not real course content."],
            caption: "This is a synthetic sample made for design review, not real course content."),
    ]),
  Clip(
    name: "command-words", duration: 24,
    scenes: [
      Scene(start: 0, end: 4, kicker: "Sample lesson", title: "Reading the question: command words",
            lines: ["What the first word asks you to do."], caption: disclosure),
      Scene(start: 4, end: 10, kicker: "State", title: "Give a short, clear answer",
            lines: ["No explanation is needed."],
            caption: "State means give a short, clear answer. No explanation is needed."),
      Scene(start: 10, end: 16, kicker: "Explain", title: "Give reasons",
            lines: ["Say why or how, and link each point", "to the idea in the question."],
            caption: "Explain means give reasons: say why or how, and link each point to the question."),
      Scene(start: 16, end: 21, kicker: "Calculate", title: "Work out a value",
            lines: ["Show your working and give the units."],
            caption: "Calculate means work out a value. Show your working and give the units."),
      Scene(start: 21, end: 24, kicker: "End of sample", title: "Synthetic sample video",
            lines: ["Made for design review. Not real course content."],
            caption: "This is a synthetic sample made for design review, not real course content."),
    ]),
  Clip(
    name: "show-working", duration: 24,
    scenes: [
      Scene(start: 0, end: 4, kicker: "Sample lesson", title: "Showing your working",
            lines: ["A two-step equation, one line at a time."], caption: disclosure),
      Scene(start: 4, end: 9, kicker: "Question", title: "Solve 3x + 5 = 20",
            lines: ["Write the equation down first."],
            caption: "The question: solve 3x plus 5 equals 20. Write the equation down first."),
      Scene(start: 9, end: 14, kicker: "Step 1", title: "3x = 15",
            lines: ["Subtract 5 from both sides."],
            caption: "Step one: subtract 5 from both sides, so 3x equals 15."),
      Scene(start: 14, end: 19, kicker: "Step 2", title: "x = 5",
            lines: ["Divide both sides by 3."],
            caption: "Step two: divide both sides by 3, so x equals 5."),
      Scene(start: 19, end: 24, kicker: "Check", title: "3 × 5 + 5 = 20",
            lines: ["Substitute the answer back in to check it."],
            caption: "Check by substituting: 3 times 5, plus 5, is 20."),
    ]),
]

// ---------------------------------------------------------------------------------------------
// Drawing

func rgb(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
  CGColor(
    srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
    blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
}

func font(_ size: CGFloat, bold: Bool = false) -> CTFont {
  let base = CTFontCreateUIFontForLanguage(.system, size, nil)!
  guard bold else { return base }
  return CTFontCreateCopyWithSymbolicTraits(base, size, nil, .traitBold, .traitBold) ?? base
}

/// Draws one line of text with its baseline `baseline` points from the top of the frame.
func text(
  _ ctx: CGContext, _ string: String, x: CGFloat, baseline: CGFloat, size: CGFloat, bold: Bool = false,
  color: CGColor, alignRight: Bool = false, tracking: CGFloat = 0
) {
  let attributes: [NSAttributedString.Key: Any] = [
    NSAttributedString.Key(kCTFontAttributeName as String): font(size, bold: bold),
    NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
    NSAttributedString.Key(kCTKernAttributeName as String): tracking,
  ]
  let line = CTLineCreateWithAttributedString(NSAttributedString(string: string, attributes: attributes))
  let lineWidth = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
  ctx.textPosition = CGPoint(x: alignRight ? x - lineWidth : x, y: CGFloat(height) - baseline)
  CTLineDraw(line, ctx)
}

func clock(_ seconds: Double) -> String {
  let s = Int(seconds.rounded(.down))
  return "\(s / 60):" + String(format: "%02d", s % 60)
}

/// Draws the frame at `time`. The poster shows the title card fully drawn, without a clock or progress.
func draw(_ ctx: CGContext, clip: Clip, time: Double, poster: Bool = false) {
  let w = CGFloat(width)
  let h = CGFloat(height)
  ctx.setFillColor(rgb(0x141518))
  ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))

  // Disclosure band along the top.
  ctx.setFillColor(rgb(0x2B2413))
  ctx.fill(CGRect(x: 0, y: h - 40, width: w, height: 40))
  text(ctx, "SYNTHETIC SAMPLE  ·  NOT A REAL LESSON", x: 48, baseline: 26, size: 14, bold: true,
       color: rgb(0xF2C25B), tracking: 1.2)
  text(ctx, "PapaCambridge prototype", x: w - 48, baseline: 26, size: 14, color: rgb(0xC9B88F), alignRight: true)

  let scene = clip.scenes.last(where: { time >= $0.start }) ?? clip.scenes[0]
  let local = time - scene.start
  let fade = { (delay: Double) -> CGFloat in poster ? 1 : CGFloat(min(1, max(0, (local - delay) / 0.4))) }

  text(ctx, scene.kicker.uppercased(), x: 72, baseline: 150, size: 18, bold: true, color: rgb(0x7DBBFF, fade(0)),
       tracking: 1.5)
  text(ctx, scene.title, x: 72, baseline: 212, size: 46, bold: true, color: rgb(0xFFFFFF, fade(0.15)))
  for (i, line) in scene.lines.enumerated() {
    text(ctx, line, x: 72, baseline: 290 + CGFloat(i) * 48, size: 28, color: rgb(0xD5D8DC, fade(0.8 + Double(i) * 1.2)))
  }

  guard !poster else { return }
  // Elapsed time and a progress line under the band, so a seek or a resume shows at a glance. The
  // bottom of the frame stays clear: the player's captions and control bar sit there.
  let progress = CGFloat(time / clip.duration)
  ctx.setFillColor(rgb(0x3C4043))
  ctx.fill(CGRect(x: 72, y: h - 96, width: w - 144, height: 3))
  ctx.setFillColor(rgb(0x38A3FF))
  ctx.fill(CGRect(x: 72, y: h - 96, width: (w - 144) * progress, height: 3))
  text(ctx, "\(clock(time)) / \(clock(clip.duration))", x: w - 72, baseline: 78, size: 16, bold: true,
       color: rgb(0xBDC1C6), alignRight: true)
  if let index = clip.scenes.firstIndex(where: { $0.start == scene.start }) {
    text(ctx, "Part \(index + 1) of \(clip.scenes.count)", x: 72, baseline: 78, size: 16, color: rgb(0x9AA0A6))
  }
}

func makeContext(_ data: UnsafeMutableRawPointer?, bytesPerRow: Int) -> CGContext {
  CGContext(
    data: data, width: width, height: height, bitsPerComponent: 8, bytesPerRow: bytesPerRow,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
}

// ---------------------------------------------------------------------------------------------
// Audio: a soft two-tone chime at the start of each scene, silence otherwise.

func chimeSamples(_ clip: Clip) -> [Int16] {
  let total = Int(clip.duration * Double(sampleRate))
  var out = [Int16](repeating: 0, count: total)
  for scene in clip.scenes {
    let begin = Int(scene.start * Double(sampleRate))
    let length = Int(0.9 * Double(sampleRate))
    for n in 0..<length where begin + n < total {
      let t = Double(n) / Double(sampleRate)
      let attack = min(1, t / 0.01)
      let envelope = attack * exp(-t * 5)
      let value = (sin(2 * .pi * 660 * t) + 0.5 * sin(2 * .pi * 990 * t)) * envelope * 0.16
      out[begin + n] = Int16(max(-1, min(1, value)) * Double(Int16.max))
    }
  }
  return out
}

func audioBuffer(_ samples: ArraySlice<Int16>, offset: Int, format: CMAudioFormatDescription) -> CMSampleBuffer {
  let bytes = samples.count * 2
  var block: CMBlockBuffer?
  CMBlockBufferCreateWithMemoryBlock(
    allocator: kCFAllocatorDefault, memoryBlock: nil, blockLength: bytes, blockAllocator: kCFAllocatorDefault,
    customBlockSource: nil, offsetToData: 0, dataLength: bytes, flags: 0, blockBufferOut: &block)
  Array(samples).withUnsafeBytes { raw in
    _ = CMBlockBufferReplaceDataBytes(
      with: raw.baseAddress!, blockBuffer: block!, offsetIntoDestination: 0, dataLength: bytes)
  }
  var buffer: CMSampleBuffer?
  CMAudioSampleBufferCreateReadyWithPacketDescriptions(
    allocator: kCFAllocatorDefault, dataBuffer: block!, formatDescription: format, sampleCount: samples.count,
    presentationTimeStamp: CMTime(value: Int64(offset), timescale: CMTimeScale(sampleRate)),
    packetDescriptions: nil, sampleBufferOut: &buffer)
  return buffer!
}

// ---------------------------------------------------------------------------------------------
// Captions and poster

func vttTime(_ seconds: Double) -> String {
  let ms = Int((seconds * 1000).rounded())
  return String(format: "%02d:%02d:%02d.%03d", ms / 3_600_000, (ms / 60_000) % 60, (ms / 1000) % 60, ms % 1000)
}

func writeCaptions(_ clip: Clip, to url: URL) throws {
  var vtt = "WEBVTT\n\nNOTE Synthetic captions for a PapaCambridge prototype sample. Not a real lesson.\n"
  for (i, scene) in clip.scenes.enumerated() {
    vtt += "\n\(i + 1)\n\(vttTime(scene.start)) --> \(vttTime(scene.end))\n\(scene.caption)\n"
  }
  try vtt.write(to: url, atomically: true, encoding: .utf8)
}

func writePoster(_ clip: Clip, to url: URL) {
  let ctx = makeContext(nil, bytesPerRow: 0)
  draw(ctx, clip: clip, time: 0, poster: true)
  let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(destination, ctx.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
  CGImageDestinationFinalize(destination)
}

// ---------------------------------------------------------------------------------------------
// Video

func writeVideo(_ clip: Clip, to url: URL) throws {
  try? FileManager.default.removeItem(at: url)
  let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
  writer.shouldOptimizeForNetworkUse = true  // moov atom first, so playback and seeking start early

  let video = AVAssetWriterInput(
    mediaType: .video,
    outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: width,
      AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 260_000,
        AVVideoMaxKeyFrameIntervalKey: Int(fps),  // a key frame every second: precise seeking
        AVVideoProfileLevelKey: AVVideoProfileLevelH264MainAutoLevel,
        AVVideoAllowFrameReorderingKey: false,
      ],
    ])
  video.expectsMediaDataInRealTime = false
  let adaptor = AVAssetWriterInputPixelBufferAdaptor(
    assetWriterInput: video,
    sourcePixelBufferAttributes: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: width,
      kCVPixelBufferHeightKey as String: height,
    ])

  let audio = AVAssetWriterInput(
    mediaType: .audio,
    outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC,
      AVSampleRateKey: sampleRate,
      AVNumberOfChannelsKey: 1,
      AVEncoderBitRateKey: 48_000,
    ])
  audio.expectsMediaDataInRealTime = false
  writer.add(video)
  writer.add(audio)

  var asbd = AudioStreamBasicDescription(
    mSampleRate: Double(sampleRate), mFormatID: kAudioFormatLinearPCM,
    mFormatFlags: kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked, mBytesPerPacket: 2,
    mFramesPerPacket: 1, mBytesPerFrame: 2, mChannelsPerFrame: 1, mBitsPerChannel: 16, mReserved: 0)
  var format: CMAudioFormatDescription?
  CMAudioFormatDescriptionCreate(
    allocator: kCFAllocatorDefault, asbd: &asbd, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil,
    extensions: nil, formatDescriptionOut: &format)

  guard writer.startWriting() else { throw writer.error ?? NSError(domain: "writer", code: 1) }
  writer.startSession(atSourceTime: .zero)

  let group = DispatchGroup()
  let frames = Int(clip.duration * Double(fps))
  var frame = 0
  group.enter()
  video.requestMediaDataWhenReady(on: DispatchQueue(label: "video")) {
    while video.isReadyForMoreMediaData && frame < frames {
      var buffer: CVPixelBuffer?
      CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
      guard let pixels = buffer else { break }
      CVPixelBufferLockBaseAddress(pixels, [])
      let ctx = makeContext(
        CVPixelBufferGetBaseAddress(pixels), bytesPerRow: CVPixelBufferGetBytesPerRow(pixels))
      draw(ctx, clip: clip, time: Double(frame) / Double(fps))
      CVPixelBufferUnlockBaseAddress(pixels, [])
      adaptor.append(pixels, withPresentationTime: CMTime(value: Int64(frame), timescale: fps))
      frame += 1
    }
    if frame >= frames {
      video.markAsFinished()
      group.leave()
    }
  }

  let samples = chimeSamples(clip)
  let chunk = 4096
  var offset = 0
  group.enter()
  audio.requestMediaDataWhenReady(on: DispatchQueue(label: "audio")) {
    while audio.isReadyForMoreMediaData && offset < samples.count {
      let end = min(offset + chunk, samples.count)
      audio.append(audioBuffer(samples[offset..<end], offset: offset, format: format!))
      offset = end
    }
    if offset >= samples.count {
      audio.markAsFinished()
      group.leave()
    }
  }

  group.wait()
  let done = DispatchSemaphore(value: 0)
  writer.finishWriting { done.signal() }
  done.wait()
  if writer.status != .completed { throw writer.error ?? NSError(domain: "writer", code: 2) }
  // The fast-start pass can leave its scratch copy (`<name>.mp4.sb-…`) beside the output.
  let dir = url.deletingLastPathComponent()
  for leftover in (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
  where leftover.hasPrefix(url.lastPathComponent + ".sb-") {
    try? FileManager.default.removeItem(at: dir.appendingPathComponent(leftover))
  }
}

// ---------------------------------------------------------------------------------------------

let scriptDir = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
let outDir = scriptDir.appendingPathComponent("../public/samples/video").standardized
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

for clip in clips {
  let base = outDir.appendingPathComponent(clip.name)
  try writeVideo(clip, to: base.appendingPathExtension("mp4"))
  writePoster(clip, to: base.appendingPathExtension("jpg"))
  try writeCaptions(clip, to: base.appendingPathExtension("vtt"))
  let size = (try? FileManager.default.attributesOfItem(atPath: base.appendingPathExtension("mp4").path)[.size]) ?? 0
  print("\(clip.name): \(clip.duration)s, \(size) bytes")
}
