import sys

file_path = '/Users/nirodkalhara/Projects/SWMS/mobile/lib/citizen_portal.dart'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Remove "View all" from the section title
target_1 = """  // ───────────────────────── Section title ─────────────────────────
  Widget _buildSectionTitle(IconData icon, String title, String action) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(icon, color: _C.green, size: 30),
              const SizedBox(width: 10),
              Text(title,
                  style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: _C.ink)),
            ],
          ),
          Row(
            children: [
              Text(action,
                  style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: _C.green)),
              const SizedBox(width: 6),
              const Icon(Icons.arrow_forward_rounded,
                  size: 20, color: _C.green),
            ],
          ),
        ],
      ),
    );
  }"""

replacement_1 = """  // ───────────────────────── Section title ─────────────────────────
  Widget _buildSectionTitle(IconData icon, String title, [String? action]) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(icon, color: _C.green, size: 30),
              const SizedBox(width: 10),
              Text(title,
                  style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: _C.ink)),
            ],
          ),
          if (action != null && action.isNotEmpty)
            Row(
              children: [
                Text(action,
                    style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: _C.green)),
                const SizedBox(width: 6),
                const Icon(Icons.arrow_forward_rounded,
                    size: 20, color: _C.green),
              ],
            ),
        ],
      ),
    );
  }"""

# Fix 2: the call site
target_call = """_buildSectionTitle(
                            Icons.grid_view_rounded, 'Services', 'View all'),"""
replacement_call = """_buildSectionTitle(
                            Icons.grid_view_rounded, 'Services'),"""

# Fix 3: 3D shadow for service cards
target_shadow = """                child: Ink(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.05),
                        blurRadius: 14,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),"""

replacement_shadow = """                child: Ink(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.15),
                        blurRadius: 12,
                        spreadRadius: 1,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),"""

content = content.replace(target_1, replacement_1)
content = content.replace(target_call, replacement_call)
content = content.replace(target_shadow, replacement_shadow)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
