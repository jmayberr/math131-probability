-- Normalize two expressions that Pandoc's MathML writer cannot parse.
function Math(expression)
  expression.text = expression.text
    :gsub("\\%-\\infty", "-\\infty")
    :gsub("\\bigm|", "\\big|")
  return expression
end
