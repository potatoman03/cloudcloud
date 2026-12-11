import SwiftUI

/// Interactive, entirely local example for the preview inspector.
struct LessonPreview: View {
  @State private var selection: Int?
  @State private var checked = false
  @State private var compact = false
  @State private var hovered: Int?
  @FocusState private var focused: Int?

  private let answers = ["2 / 3", "3 / 2", "−2 / 3", "2"]
  private let letters = ["A", "B", "C", "D"]
  private let accent = Color(red: 0.345, green: 0.255, blue: 0.678)
  private let cream = Color(red: 0.98, green: 0.973, blue: 0.949)
  private let ink = Color(red: 0.16, green: 0.165, blue: 0.19)

  var body: some View {
    VStack(spacing: 10) {
      VStack(spacing: 0) {
        addressBar
        ScrollView {
          lesson
            .padding(.horizontal, compact ? 18 : 22)
            .padding(.vertical, 20)
        }
        .background(cream)
        .scrollBounceBehavior(.basedOnSize)
      }
      .clipShape(.rect(cornerRadius: 12))
      .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1)))
      HStack {
        Label("lesson-slope", systemImage: "arrow.triangle.branch")
        Spacer()
        Text("Local sample")
      }
      .font(.system(size: 12))
      .foregroundStyle(.secondary)
      .padding(.horizontal, 4)
    }
    .frame(maxWidth: compact ? 375 : 750)
    .frame(maxWidth: .infinity)
  }

  private var addressBar: some View {
    HStack(spacing: 10) {
      Button {
        selection = nil
        checked = false
        focused = nil
      } label: {
        Label("Restart lesson", systemImage: "arrow.clockwise")
      }
      .help("Restart lesson")

      HStack(spacing: 7) {
        Image(systemName: "lock").font(.system(size: 11))
        Text("tutor.local / practice / slope").lineLimit(1).truncationMode(.middle)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 10)
      .padding(.vertical, 6)
      .background(.black.opacity(0.26), in: .rect(cornerRadius: 6))

      Button {
        compact.toggle()
      } label: {
        Label(
          compact ? "Desktop width" : "Phone width",
          systemImage: compact ? "desktopcomputer" : "iphone")
      }
      .help(compact ? "Desktop width" : "Phone width")
    }
    .labelStyle(.iconOnly)
    .buttonStyle(.plain)
    .font(.system(size: 12))
    .foregroundStyle(.white.opacity(0.82))
    .padding(.horizontal, 14)
    .padding(.vertical, 8)
    .background(Color(red: 0.14, green: 0.145, blue: 0.165))
  }

  private var lesson: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 6) {
        Image(systemName: "graduationcap").font(.system(size: 16))
        Text("Tutor").fontWeight(.semibold)
        Spacer()
        Text("Algebra   /   Linear equations").font(.system(size: 12))
          .foregroundStyle(ink.opacity(0.68))
      }
      .foregroundStyle(accent)

      VStack(alignment: .leading, spacing: 5) {
        Text("Find the slope")
          .font(.custom("Georgia", size: compact ? 26 : 30))
          .tracking(-0.8)
          .accessibilityAddTraits(.isHeader)
        Text("What is the slope of the line through points A and B?")
          .foregroundStyle(ink.opacity(0.74))
          .fixedSize(horizontal: false, vertical: true)
      }

      SlopeGraph()
        .aspectRatio(400.0 / 194.0, contentMode: .fit)
        .frame(maxWidth: 550)
        .frame(maxWidth: .infinity)

      Grid(horizontalSpacing: 8, verticalSpacing: 8) {
        GridRow {
          choice(0)
          choice(1)
        }
        GridRow {
          choice(2)
          choice(3)
        }
      }
      .onKeyPress(keys: [.leftArrow, .rightArrow, .upArrow, .downArrow]) { key in
        guard let current = focused else { return .ignored }
        let next = current ^ ((key.key == .leftArrow || key.key == .rightArrow) ? 1 : 2)
        focused = next
        return .handled
      }
      .onKeyPress(characters: CharacterSet(charactersIn: "abcdABCD")) { key in
        guard key.modifiers.isDisjoint(with: [.command, .control, .option]),
          let index = letters.firstIndex(of: key.characters.uppercased())
        else { return .ignored }
        choose(index)
        return .handled
      }

      HStack(spacing: 12) {
        Text(feedback)
          .font(.system(size: 12, weight: .medium))
          .foregroundStyle(selection == 0 ? Color(red: 0.08, green: 0.43, blue: 0.29) : ink)
          .fixedSize(horizontal: false, vertical: true)
        Spacer(minLength: 0)
        Button {
          checked = true
        } label: {
          HStack {
            Text("Check answer")
            Image(systemName: "arrow.right")
          }
          .fontWeight(.medium)
          .foregroundStyle(.white)
          .padding(.horizontal, 15)
          .padding(.vertical, 10)
          .background(accent, in: .rect(cornerRadius: 8))
        }
        .buttonStyle(.plain)
        .fixedSize()
        .onKeyPress(.return) {
          checked = true
          return .handled
        }
      }
    }
    .foregroundStyle(ink)
    .font(.system(size: 13))
  }

  private func choice(_ index: Int) -> some View {
    let selected = selection == index
    let active = selected || hovered == index
    let shape = RoundedRectangle(cornerRadius: 8)
    return Button {
      choose(index)
    } label: {
      HStack(spacing: 14) {
        Text(letters[index])
          .font(.system(size: 11, weight: .medium))
          .foregroundStyle(active ? accent : ink.opacity(0.65))
        Text(answers[index]).font(.system(size: 15, weight: .medium))
        Spacer(minLength: 0)
        if selected {
          Image(systemName: "checkmark").accessibilityHidden(true)
        }
      }
      .foregroundStyle(active ? accent : ink)
      .padding(.horizontal, 14)
      .frame(maxWidth: .infinity, minHeight: 42)
      .background(
        active ? Color(red: 0.933, green: 0.922, blue: 1) : Color.white.opacity(0.78), in: shape
      )
      .overlay(shape.strokeBorder(active ? accent.opacity(0.75) : ink.opacity(0.15)))
      .contentShape(shape)
    }
    .buttonStyle(.plain)
    .focused($focused, equals: index)
    .onHover { inside in hovered = inside ? index : nil }
    .onKeyPress(.return) {
      choose(index)
      return .handled
    }
    .accessibilityAddTraits(selected ? .isSelected : [])
  }

  private func choose(_ index: Int) {
    selection = index
    checked = false
    focused = index
  }

  private var feedback: String {
    guard checked else { return "" }
    guard let selection else { return "Choose an answer." }
    return selection == 0 ? "Correct! Rise 2, run 3." : "Try again. Divide rise by run."
  }
}

private struct SlopeGraph: View {
  var body: some View {
    Canvas { context, size in
      // Equal x and y scales keep the displayed slope equal to the coordinate slope.
      let unit = size.width * 38 / 400
      let origin = CGPoint(x: size.width * 66 / 400, y: size.height * 171 / 194)
      func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
        CGPoint(x: origin.x + x * unit, y: origin.y - y * unit)
      }
      let purple = Color(red: 0.392, green: 0.294, blue: 0.753)
      let axis = Color(red: 0.36, green: 0.34, blue: 0.32)
      var grid = Path()
      for x in -1...8 {
        grid.move(to: point(CGFloat(x), -1))
        grid.addLine(to: point(CGFloat(x), 5))
      }
      for y in 0...4 {
        grid.move(to: point(-2, CGFloat(y)))
        grid.addLine(to: point(9, CGFloat(y)))
      }
      context.stroke(grid, with: .color(axis.opacity(0.16)), lineWidth: 0.8)

      var axes = Path()
      axes.move(to: point(-2, 0))
      axes.addLine(to: point(9, 0))
      axes.move(to: point(0, -1))
      axes.addLine(to: point(0, 5))
      context.stroke(axes, with: .color(axis.opacity(0.6)), lineWidth: 1)

      for x in 0...8 {
        let tick = Text(String(x)).font(.system(size: 11)).foregroundColor(axis)
        context.draw(tick, at: CGPoint(x: point(CGFloat(x), 0).x, y: origin.y + 12))
      }
      for y in [2, 4] {
        let tick = Text(String(y)).font(.system(size: 11)).foregroundColor(axis)
        context.draw(tick, at: CGPoint(x: origin.x - 11, y: point(0, CGFloat(y)).y))
      }

      let a = point(1, 2)
      let b = point(4, 4)
      var guide = Path()
      guide.addLines([a, point(4, 2), b])
      context.stroke(
        guide, with: .color(purple.opacity(0.6)),
        style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))

      var line = Path()
      line.addLines([point(-2, 0), point(7, 6)])
      context.stroke(line, with: .color(purple), lineWidth: 3)
      for center in [a, b] {
        let dot = Path(ellipseIn: CGRect(x: center.x - 6, y: center.y - 6, width: 12, height: 12))
        context.fill(dot, with: .color(purple))
        context.stroke(dot, with: .color(.white), lineWidth: 2)
      }
      let font = Font.system(size: 13, weight: .semibold)
      context.draw(
        Text("A (1, 2)").font(font).foregroundColor(purple),
        at: CGPoint(x: a.x + 12, y: a.y + 16), anchor: .leading)
      context.draw(
        Text("B (4, 4)").font(font).foregroundColor(purple),
        at: CGPoint(x: b.x + 12, y: b.y + 2), anchor: .leading)
    }
    .clipped()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("A line through A at x 1, y 2 and B at x 4, y 4.")
  }
}
