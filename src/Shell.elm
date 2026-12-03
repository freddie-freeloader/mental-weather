module Shell exposing (keepsMoreOpen, primaryCount, restoresFocus, shortLabel)

{-| Pansies rules for the section bar. The drawing lives in Flowers.

-}


primaryCount : Int
primaryCount =
    4


shortLabel : Int -> String -> String
shortLabel index label =
    if index == 0 then
        "Morning"

    else if index == 1 then
        "Evening"

    else
        label


{-| Arrow keys move the section and leave the More panel as it is.
-}
keepsMoreOpen : Bool -> Bool
keepsMoreOpen fromArrow =
    fromArrow


{-| A click on a More item returns focus to the More button.
-}
restoresFocus : Bool -> Int -> Bool
restoresFocus fromArrow index =
    not fromArrow && index >= primaryCount
