module Flowers.LetterCard exposing (view)

{-| A sheet with a wax dot, for a letter or a likeness card.

@docs view

-}

import Flowers.WaxSeal as WaxSeal
import Html exposing (Html, div)
import Html.Attributes exposing (class)


{-| Children follow the wax dot.
-}
view : List (Html.Attribute msg) -> List (Html msg) -> Html msg
view attrs children =
    div (class "letter-card" :: attrs) (WaxSeal.dot :: children)
