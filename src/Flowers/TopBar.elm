module Flowers.TopBar exposing (view)

{-| The top bar that lines up the brand, the sections, and the ink control.

@docs view

-}

import Html exposing (Html, header)
import Html.Attributes exposing (class)


{-| Extra attributes are for the host app. The class `topbar` is always set.
-}
view : List (Html.Attribute msg) -> List (Html msg) -> Html msg
view attrs children =
    header (class "topbar" :: attrs) children
