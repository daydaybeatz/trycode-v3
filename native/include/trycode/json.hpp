#pragma once

#include <cstddef>
#include <map>
#include <optional>
#include <string>
#include <string_view>
#include <variant>
#include <vector>

namespace trycode::json {

struct Value {
  using Array = std::vector<Value>;
  using Object = std::map<std::string, Value, std::less<>>;
  using Storage = std::variant<std::nullptr_t, bool, double, std::string, Array, Object>;

  Storage data{nullptr};

  [[nodiscard]] const Array* array() const;
  [[nodiscard]] const Object* object() const;
  [[nodiscard]] const std::string* string() const;
  [[nodiscard]] const double* number() const;
};

struct ParseError {
  std::string message;
  std::size_t line{1};
  std::size_t column{1};
};

struct ParseResult {
  std::optional<Value> value;
  std::optional<ParseError> error;
  [[nodiscard]] explicit operator bool() const { return value.has_value(); }
};

[[nodiscard]] ParseResult parse(std::string_view source);

}  // namespace trycode::json
