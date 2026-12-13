#include <expected>
#include <print>
#include <ranges>
#include <vector>
#include <bit>
#include <cassert>
constexpr int mode() { if consteval { return 23; } else { return 42; } }
static_assert(__cplusplus >= 202302L);
static_assert(mode() == 23);
int main() {
    std::expected<int,int> x = 23;
    auto v = std::views::iota(1,4) | std::ranges::to<std::vector>();
    assert(std::byteswap(0x12345678u) == 0x78563412u);
    assert(mode() == 42);
    std::println("C++{} {} {}", *x, v.size(), __cplusplus);
}
