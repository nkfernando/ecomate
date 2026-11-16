import sys

file_path = '/Users/nirodkalhara/Projects/SWMS/mobile/lib/citizen_portal.dart'

with open(file_path, 'rb') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    try:
        decoded_line = line.decode('utf-8', errors='ignore')
        if '// Blue wave' in decoded_line:
            break
        new_lines.append(decoded_line)
    except:
        pass

append_str = """    // Blue wave
    final w2 = Path()
      ..moveTo(size.width * 0.4, size.height)
      ..cubicTo(size.width * 0.6, size.height * 0.4, size.width * 0.8,
          size.height * 1.1, size.width, size.height * 0.6)
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(w2, Paint()..color = Colors.white.withOpacity(0.12));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// ------------------------- Bottom nav shape -------------------------
class _NavBarPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const r = 24.0; // top corner radius
    const notchR = 38.0; // notch radius around FAB
    final cx = size.width / 2; // center item

    final path = Path()
      ..moveTo(0, r)
      ..quadraticBezierTo(0, 0, r, 0)
      ..lineTo(cx - notchR - 12, 0)
      ..cubicTo(cx - notchR + 2, 0, cx - notchR + 4, 12, cx - notchR + 12, 18)
      ..arcToPoint(Offset(cx + notchR - 12, 18),
          radius: const Radius.circular(notchR - 6), clockwise: false)
      ..cubicTo(cx + notchR - 4, 12, cx + notchR - 2, 0, cx + notchR + 12, 0)
      ..lineTo(size.width - r, 0)
      ..quadraticBezierTo(size.width, 0, size.width, r)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();

    canvas.drawShadow(path, Colors.black.withOpacity(0.25), 12, false);
    canvas.drawPath(path, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
"""

with open(file_path, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)
    f.write(append_str)

